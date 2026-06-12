import { conceptGenerator } from './ConceptGenerator'
import { settingGenerator } from './SettingGenerator'
import { characterGenerator } from './CharacterGenerator'
import { outlineGenerator } from './OutlineGenerator'
import { chapterGenerator } from './ChapterGenerator'
import { continuationChapterGenerator } from './ContinuationChapterGenerator'
import { reviewGenerator } from './ReviewGenerator'
import { polishGenerator } from './PolishGenerator'
import { chapterSummaryGenerator } from './ChapterSummaryGenerator'
import { storyEventExtractor } from './StoryEventExtractor'
import { characterStateUpdater } from './CharacterStateUpdater'
import { foreshadowingTracker } from './ForeshadowingTracker'
import { projectRepository } from '../repositories/ProjectRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { outlineRepository } from '../repositories/OutlineRepository'
import { conceptRepository } from '../repositories/ConceptRepository'
import { settingRepository } from '../repositories/SettingRepository'
import { characterRepository } from '../repositories/CharacterRepository'
import { ProjectStateGuard } from './ProjectStateGuard'
import { prisma } from '../lib/prisma'
import { AppError, ErrorCode } from '../utils/errors'
import { logger } from '../utils/logger'
import { memoryPipelineService } from './MemoryPipelineService'
import { chapterVersionService } from './ChapterVersionService'
import { experienceEvaluationService, tensionCurveService } from './V25KnowledgeServices'
import { reactiveGenerationLoop } from './scene/V30SceneServices'
import { workflowRecoveryService } from './WorkflowRecoveryService'
import { projectLock } from '../utils/projectLock'
import { ProjectStatus, STATE_TRANSITIONS } from '@novel-agent/shared'

export class NovelOrchestrator {
  private async preserveRecoverableStatus(projectId: string, fallbackStatus = 'FAILED') {
    const recovery = await workflowRecoveryService.inferProjectStatus(projectId)
    if (recovery.recoverable && recovery.inferredStatus !== 'FAILED') {
      await projectRepository.updateStatus(projectId, recovery.inferredStatus, recovery.inferredStatus)
      if (recovery.chapterNo && ['CHAPTER_GENERATED', 'CHAPTER_REVIEWED', 'CHAPTER_POLISHED'].includes(recovery.inferredStatus)) {
        await projectRepository.update(projectId, { lastGeneratedChapterNo: recovery.chapterNo })
      }
      return
    }
    await projectRepository.updateStatus(projectId, fallbackStatus, fallbackStatus)
  }

  async generateConcepts(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['INIT', 'FAILED'], 'generateConcepts')
    try { return await conceptGenerator.generate(projectId) } catch (e) { await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED'); throw e }
  }

  async selectConcept(projectId: string, conceptId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CONCEPT_GENERATED'], 'selectConcept')
    return projectRepository.update(projectId, { selectedConceptId: conceptId, status: 'CONCEPT_SELECTED', currentStage: 'CONCEPT_SELECTED' })
  }

  async generateSetting(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CONCEPT_SELECTED'], 'generateSetting')
    try { return await settingGenerator.generate(projectId) } catch (e) { await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED'); throw e }
  }

  async generateCharacters(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['SETTING_GENERATED'], 'generateCharacters')
    try { return await characterGenerator.generate(projectId) } catch (e) { await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED'); throw e }
  }

  async generateOutline(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHARACTER_GENERATED'], 'generateOutline')
    try { return await outlineGenerator.generate(projectId) } catch (e) { await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED'); throw e }
  }

 async generateChapter(projectId: string, chapterNo: number, options: { mode?: 'chapter' | 'scene' } = {}) {
   projectLock.acquire(projectId, '生成章节')
   try {
   const project = await projectRepository.findById(projectId)
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   ProjectStateGuard.assertProjectInStatus(project, ['OUTLINE_GENERATED', 'READY_FOR_NEXT_CHAPTER', 'CHAPTER_GENERATING'], 'generateChapter')
   await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATING', 'CHAPTER_GENERATING')
   try {
     if (options.mode === 'scene') {
       const sceneResult = await reactiveGenerationLoop.generateChapterByScenes({
         projectId,
         chapterNo,
         options: { forceReplan: true, autoCompose: true },
       })
       const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
       if (chapter) {
         await chapterRepository.update(projectId, chapterNo, { generationMode: 'scene' })
       }
       await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
       await projectRepository.update(projectId, { lastGeneratedChapterNo: chapterNo })
       return { chapter, sceneResult }
     }
     if (chapterNo > 1) {
       const outline = await outlineRepository.findByChapterNo(projectId, chapterNo)
       if (!outline) throw new AppError(ErrorCode.OUTLINE_NOT_FOUND, 'No outline for chapter ' + chapterNo, 404)
       const result = await continuationChapterGenerator.generate(projectId, chapterNo, outline)
       await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
       await projectRepository.update(projectId, { lastGeneratedChapterNo: chapterNo })
       return result
     }
     const result = await chapterGenerator.generate(projectId, chapterNo)
     await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
     await projectRepository.update(projectId, { lastGeneratedChapterNo: chapterNo })
     return result
   } catch (e) { await this.preserveRecoverableStatus(projectId); throw e }
   } finally { projectLock.release(projectId) }
 }

  async reviewChapter(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, '审阅章节')
    try {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_GENERATED'], 'reviewChapter')
    try { return await reviewGenerator.generate(projectId, chapterNo) } catch (e) { await this.preserveRecoverableStatus(projectId); throw e }
    } finally { projectLock.release(projectId) }
  }

  async polishChapter(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, '润色章节')
    try {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_REVIEWED', 'CHAPTER_POLISHED', 'CHAPTER_POLISHING'], 'polishChapter')
    try { return await polishGenerator.generate(projectId, chapterNo) } catch (e) { await this.preserveRecoverableStatus(projectId); throw e }
    } finally { projectLock.release(projectId) }
  }

 private async runAcceptedChapterPostProcess(projectId: string, chapterNo: number) {
   await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSING', 'CHAPTER_POST_PROCESSING')
   let pipelineResult: any = null
   try {
     pipelineResult = await memoryPipelineService.runAfterChapterAccepted({ projectId, chapterNo })
     if (pipelineResult?.errors?.length) {
       throw new AppError(
         ErrorCode.MEMORY_PIPELINE_FAILED,
         'Memory pipeline failed: ' + pipelineResult.errors.join('; '),
         500,
       )
     }
     logger.info('Memory pipeline result for chapter ' + chapterNo + ': ' + JSON.stringify(pipelineResult))
     try {
       await experienceEvaluationService.evaluateChapter({ projectId, chapterNo })
     } catch (e) {
       logger.warn('Experience evaluation failed for chapter ' + chapterNo + ': ' + String(e))
     }
     try {
       const tensionPoint = await tensionCurveService.createOrUpdatePoint({ projectId, chapterNo })
       pipelineResult.tensionCurvePointId = tensionPoint.id
     } catch (e) {
       logger.warn('Tension curve update failed for chapter ' + chapterNo + ': ' + String(e))
     }
     await prisma.$transaction(async (tx) => {
       await projectRepository.updateStatus(projectId, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER', tx)
       await projectRepository.update(projectId, { lastAcceptedChapterNo: chapterNo }, tx)
     })
   } catch (e) {
     logger.error('Memory pipeline failed for chapter ' + chapterNo + ': ' + String(e))
     await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSING_FAILED', 'CHAPTER_POST_PROCESSING_FAILED')
   }
   return { pipelineResult }
 }

 /**
  * Public entry point for post-processing an accepted chapter.
  * Validates project and chapter state, then delegates to the private pipeline method.
  * Used by routes that need to trigger post-processing without going through acceptChapter.
  */
 async postProcessAcceptedChapter(projectId: string, chapterNo: number) {
   const project = await projectRepository.findById(projectId)
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (!chapter || (chapter as any).status !== 'FINAL') {
     throw new AppError(ErrorCode.CHAPTER_NOT_ACCEPTED, 'Chapter not accepted yet', 400)
   }
   return this.runAcceptedChapterPostProcess(projectId, chapterNo)
 }

 async acceptChapter(projectId: string, chapterNo: number) {
   projectLock.acquire(projectId, '采纳章节')
   try {
   const project = await projectRepository.findById(projectId)
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_POLISHED'], 'acceptChapter')
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (chapter?.polishedContent) {
     await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.polishedContent, status: 'FINAL' })
   }
   return this.runAcceptedChapterPostProcess(projectId, chapterNo)
   } finally { projectLock.release(projectId) }
 }

 async acceptOriginalChapter(projectId: string, chapterNo: number) {
   projectLock.acquire(projectId, '采纳原稿')
   try {
   const project = await projectRepository.findById(projectId)
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_REVIEWED', 'CHAPTER_POLISHED', 'CHAPTER_POLISHING'], 'acceptOriginalChapter')
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (!chapter?.content) throw new AppError(ErrorCode.VALIDATION_ERROR, 'No original content, cannot accept directly')
   await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.content, status: 'FINAL' })
   return this.runAcceptedChapterPostProcess(projectId, chapterNo)
   } finally { projectLock.release(projectId) }
 }
 async useOriginalAsFinal(projectId: string, chapterNo: number) {
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (!chapter?.content) throw new AppError(ErrorCode.VALIDATION_ERROR, 'No original content, cannot switch final draft')
   await prisma.$transaction(async (tx) => {
     await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.content, status: 'FINAL' }, tx)
     await chapterVersionService.createVersion({
       projectId,
       chapterId: chapter.id,
       chapterNo,
       versionType: 'RESTORED',
       title: chapter.title,
       content: chapter.content,
       changeReason: 'Switched to original as final because polished review scored lower',
       source: 'use_original_final',
     }, tx)
   })
   return chapterRepository.findByProjectAndNo(projectId, chapterNo)
 }
 async repolishHistoricalChapter(projectId: string, chapterNo: number) {
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (!chapter?.content) throw new AppError(ErrorCode.VALIDATION_ERROR, 'No original content for re-polish')
   const wasFinal = chapter.status === 'FINAL' || Boolean(chapter.finalContent)
   if (!chapter.polishedContent && !wasFinal) {
     throw new AppError(ErrorCode.VALIDATION_ERROR, 'Only accepted historical chapters can be re-polished')
   }
   const result = await polishGenerator.generate(projectId, chapterNo)
   if (wasFinal) {
     await chapterRepository.update(projectId, chapterNo, { status: 'FINAL' })
   }
   await chapterVersionService.createVersion({
     projectId,
     chapterId: chapter.id,
     chapterNo,
     versionType: 'POLISHED',
     title: chapter.title,
     content: (result as any)?.polishedContent || '',
     changeReason: 'Re-polished historical chapter',
     source: 'repolish_historical',
   })
   return result
 }
  async generateNextChapter(projectId: string, options: { autoReviewAndPolish?: boolean; mode?: 'chapter' | 'scene' } = {}) {
    projectLock.acquire(projectId, '生成下一章')
    try {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['READY_FOR_NEXT_CHAPTER'], 'generateNextChapter')
    const chapters = await chapterRepository.findByProjectId(projectId)
    const nextChapterNo = chapters.length > 0 ? Math.max(...chapters.map((c: any) => c.chapterNo)) + 1 : 1
    const outline = await outlineRepository.findByChapterNo(projectId, nextChapterNo)
    if (!outline) throw new AppError(ErrorCode.OUTLINE_NOT_FOUND, 'No outline for chapter ' + nextChapterNo, 404)
    await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATING', 'CHAPTER_GENERATING')
    try {
      if (options.mode === 'scene') {
        // Directly call scene generation — skip generateChapter() to avoid redundant state guard
        const sceneResult = await reactiveGenerationLoop.generateChapterByScenes({
          projectId,
          chapterNo: nextChapterNo,
          options: { forceReplan: true, autoCompose: true },
        })
        const chapter = await chapterRepository.findByProjectAndNo(projectId, nextChapterNo)
        if (chapter) {
          await chapterRepository.update(projectId, nextChapterNo, { generationMode: 'scene' })
        }
      } else {
        await continuationChapterGenerator.generate(projectId, nextChapterNo, outline)
      }
      await prisma.$transaction(async (tx) => {
        await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED', tx)
        await projectRepository.update(projectId, { lastGeneratedChapterNo: nextChapterNo }, tx)
      })
      if (options.autoReviewAndPolish) {
        await this.reviewChapter(projectId, nextChapterNo)
        await this.polishChapter(projectId, nextChapterNo)
      }
      return await chapterRepository.findByProjectAndNo(projectId, nextChapterNo)
    } catch (e) {
      await this.preserveRecoverableStatus(projectId)
      if (!(e instanceof AppError)) { logger.error('Next chapter generation failed: ' + String(e)) }
      throw e
    }
    } finally { projectLock.release(projectId) }
  }

  async batchGenerateChapters(projectId: string, count: 1 | 3 | 5, autoAcceptPolished: boolean, options: { mode?: 'chapter' | 'scene' } = {}) {
    projectLock.acquire(projectId, '批量生成章节')
    try {
    if (![1, 3, 5].includes(count)) throw new AppError(ErrorCode.VALIDATION_ERROR, 'count must be 1, 3, or 5', 400)
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['READY_FOR_NEXT_CHAPTER'], 'batchGenerateChapters')
    const generatedChapters = []
    for (let i = 0; i < count; i++) {
      const chapter = await this.generateNextChapter(projectId, { autoReviewAndPolish: true, mode: options.mode })
      if (!chapter) break
      if (autoAcceptPolished) { await this.acceptChapter(projectId, chapter.chapterNo) } else { break }
      generatedChapters.push(chapter)
    }
    return generatedChapters
    } finally { projectLock.release(projectId) }
  }

  async generateChapterSummary(projectId: string, chapterNo: number) { return chapterSummaryGenerator.generate(projectId, chapterNo) }
  async extractStoryEvents(projectId: string, chapterNo: number) { return storyEventExtractor.extract(projectId, chapterNo) }
  async updateCharacterStates(projectId: string, chapterNo: number) { return characterStateUpdater.update(projectId, chapterNo) }
  async trackForeshadowing(projectId: string, chapterNo: number) { return foreshadowingTracker.track(projectId, chapterNo) }

  async resetToStage(projectId: string, targetStage: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

    // Validate no chapters exist — rollback only allowed before chapter generation
    const chapters = await chapterRepository.findByProjectId(projectId)
    if (chapters.length > 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'Cannot reset after chapters have been generated', 400)
    }

    // Determine the reset action name from targetStage
    const actionMap: Record<string, string> = {
      [ProjectStatus.INIT]: 'resetToInit',
      [ProjectStatus.CONCEPT_GENERATED]: 'resetToConceptGenerated',
      [ProjectStatus.CONCEPT_SELECTED]: 'resetToConceptSelected',
      [ProjectStatus.SETTING_GENERATED]: 'resetToSettingGenerated',
      [ProjectStatus.CHARACTER_GENERATED]: 'resetToCharacterGenerated',
      [ProjectStatus.OUTLINE_GENERATED]: 'resetToOutlineGenerated',
      [ProjectStatus.READY_FOR_NEXT_CHAPTER]: 'resetToReadyForNextChapter',
    }
    const action = actionMap[targetStage]
    if (!action) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'Invalid target stage: ' + targetStage, 400)
    }

    // Validate current status allows this reset via STATE_TRANSITIONS
    const allowedStatuses = STATE_TRANSITIONS[action]
    if (!allowedStatuses || !allowedStatuses.includes(project.status)) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'Cannot reset from ' + project.status + ' to ' + targetStage, 400)
    }

    await prisma.$transaction(async (tx) => {
      // Clean up downstream data based on targetStage
      if (targetStage === ProjectStatus.INIT) {
        await outlineRepository.deleteByProjectId(projectId, tx)
        await characterRepository.deleteByProjectId(projectId, tx)
        await settingRepository.deleteByProjectId(projectId, tx)
        await conceptRepository.deactivateByProjectId(projectId, tx)
        await projectRepository.update(projectId, { selectedConceptId: undefined }, tx)
      } else if (targetStage === ProjectStatus.CONCEPT_GENERATED) {
        await outlineRepository.deleteByProjectId(projectId, tx)
        await characterRepository.deleteByProjectId(projectId, tx)
        await settingRepository.deleteByProjectId(projectId, tx)
        await projectRepository.update(projectId, { selectedConceptId: undefined }, tx)
      } else if (targetStage === ProjectStatus.CONCEPT_SELECTED) {
        await outlineRepository.deleteByProjectId(projectId, tx)
        await characterRepository.deleteByProjectId(projectId, tx)
        await settingRepository.deleteByProjectId(projectId, tx)
      } else if (targetStage === ProjectStatus.SETTING_GENERATED) {
        await outlineRepository.deleteByProjectId(projectId, tx)
        await characterRepository.deleteByProjectId(projectId, tx)
      } else if (targetStage === ProjectStatus.CHARACTER_GENERATED) {
        await outlineRepository.deleteByProjectId(projectId, tx)
      } else if (targetStage === ProjectStatus.OUTLINE_GENERATED) {
        // No downstream data to clean — outlines already exist
      } else if (targetStage === ProjectStatus.READY_FOR_NEXT_CHAPTER) {
        // No downstream data to clean — ready to generate next chapter
      }

      // Fix stale chapter counters when resetting to pre-chapter stages
      if (targetStage !== ProjectStatus.READY_FOR_NEXT_CHAPTER) {
        const chapters = await chapterRepository.findByProjectId(projectId, undefined, tx)
        if (chapters.length === 0) {
          await projectRepository.update(projectId, { lastGeneratedChapterNo: 0, lastAcceptedChapterNo: 0 }, tx)
        }
      }

      await projectRepository.updateStatus(projectId, targetStage, targetStage, tx)
      logger.info('Project ' + projectId + ' reset to stage ' + targetStage)
    })

    return projectRepository.findById(projectId)
  }
}

export const orchestrator = new NovelOrchestrator()
