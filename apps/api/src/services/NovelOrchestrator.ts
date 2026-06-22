import { conceptGenerator } from './ConceptGenerator'
import { settingGenerator } from './SettingGenerator'
import { characterGenerator } from './CharacterGenerator'
import { outlineGenerator } from './OutlineGenerator'
import { chapterGenerator } from './ChapterGenerator'
import { reviewGenerator } from './ReviewGenerator'
import { polishGenerator } from './PolishGenerator'
import { chapterSummaryGenerator } from './ChapterSummaryGenerator'
import { storyEventExtractor } from './StoryEventExtractor'
import { characterStateUpdater } from './CharacterStateUpdater'
import { foreshadowingTracker } from './ForeshadowingTracker'
import { continuationChapterGenerator } from './ContinuationChapterGenerator'
import { reactiveGenerationLoop } from './scene/V30SceneServices'
import { memoryPipelineService } from './MemoryPipelineService'
import { chapterVersionService } from './ChapterVersionService'
import { projectLock } from '../utils/projectLock'
import { workflowRecoveryService } from './WorkflowRecoveryService'
import { experienceEvaluationService, tensionCurveService } from './V25KnowledgeServices'
import { projectRepository } from '../repositories/ProjectRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { conceptRepository } from '../repositories/ConceptRepository'
import { outlineRepository } from '../repositories/OutlineRepository'
import { settingRepository } from '../repositories/SettingRepository'
import { characterRepository } from '../repositories/CharacterRepository'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { eventLogRepository } from '../repositories/EventLogRepository'
import { temporalStateRepository } from '../repositories/TemporalStateRepository'
import { liveStateCacheRepository } from '../repositories/LiveStateCacheRepository'
import { snapshotRepository } from '../repositories/SnapshotRepository'
import { reviewRepository } from '../repositories/ReviewRepository'
import { scenePlanRepository } from '../repositories/ScenePlanRepository'
import { sceneDraftRepository } from '../repositories/SceneDraftRepository'
import { sceneValidationRepository } from '../repositories/SceneValidationRepository'
import { sceneRepairRepository } from '../repositories/SceneRepairRepository'
import { sceneStatePatchRepository } from '../repositories/SceneStatePatchRepository'
import { sceneLoopRunRepository } from '../repositories/SceneLoopRunRepository'
import { chapterCompositionRepository } from '../repositories/ChapterCompositionRepository'
import { experienceEvaluationRepository } from '../repositories/ExperienceEvaluationRepository'
import { tensionCurvePointRepository } from '../repositories/TensionCurvePointRepository'
import { chapterVersionRepository } from '../repositories/ChapterVersionRepository'
import { ProjectStateGuard } from './ProjectStateGuard'
import { AppError, ErrorCode } from '../utils/errors'
import { logger } from '../utils/logger'
import { prisma } from '../lib/prisma'

export class NovelOrchestrator {
  // ─── Planning stages ───────────────────────────────────────────────

  async generateConcepts(projectId: string) {
    projectLock.acquire(projectId, 'generateConcepts')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'CONCEPT_GENERATING', 'generateConcepts')
      await projectRepository.updateStatus(projectId, 'CONCEPT_GENERATING', 'CONCEPT_GENERATING')
      try {
        return await conceptGenerator.generate(projectId)
      } catch (e) {
        await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  async selectConcept(projectId: string, conceptId: string) {
    projectLock.acquire(projectId, 'selectConcept')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'CONCEPT_SELECTED', 'selectConcept')
      return projectRepository.update(projectId, { selectedConceptId: conceptId, status: 'CONCEPT_SELECTED', currentStage: 'CONCEPT_SELECTED' })
    } finally {
      projectLock.release(projectId)
    }
  }

  async generateSetting(projectId: string) {
    projectLock.acquire(projectId, 'generateSetting')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'SETTING_GENERATING', 'generateSetting')
      await projectRepository.updateStatus(projectId, 'SETTING_GENERATING', 'SETTING_GENERATING')
      try {
        return await settingGenerator.generate(projectId)
      } catch (e) {
        await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  async generateCharacters(projectId: string) {
    projectLock.acquire(projectId, 'generateCharacters')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'CHARACTER_GENERATING', 'generateCharacters')
      await projectRepository.updateStatus(projectId, 'CHARACTER_GENERATING', 'CHARACTER_GENERATING')
      try {
        return await characterGenerator.generate(projectId)
      } catch (e) {
        await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  async generateOutline(projectId: string) {
    projectLock.acquire(projectId, 'generateOutline')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'OUTLINE_GENERATING', 'generateOutline')
      await projectRepository.updateStatus(projectId, 'OUTLINE_GENERATING', 'OUTLINE_GENERATING')
      try {
        return await outlineGenerator.generate(projectId)
      } catch (e) {
        await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  // ─── Chapter generation ────────────────────────────────────────────

  async generateChapter(projectId: string, chapterNo: number, options?: { mode?: 'chapter' | 'scene' }) {
    projectLock.acquire(projectId, 'generateChapter')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'CHAPTER_GENERATING', 'generateChapter')
      await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATING', 'CHAPTER_GENERATING')

      try {
        if (options?.mode === 'scene' || (chapterNo > 1 && options?.mode !== 'chapter')) {
          // Scene mode: use V3.0 reactive generation loop
          if (chapterNo === 1) {
            // Chapter 1 with scene mode: still use chapterGenerator for initial, then scene loop
            await chapterGenerator.generate(projectId, chapterNo)
          }
          const sceneResult = await reactiveGenerationLoop.generateChapterByScenes({
            projectId,
            chapterNo,
            options: { autoCompose: true },
          })
          await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
          await projectRepository.update(projectId, { lastGeneratedChapterNo: chapterNo })
          const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
          // Return both chapter data and scene loop result for callers that need it
          return { ...chapter, sceneResult }
        }

        if (chapterNo > 1) {
          // Chapter mode for ch2+: use continuation chapter generator with V2.5→V2→V1.5 fallback chain
          const outline = await outlineRepository.findByChapterNo(projectId, chapterNo)
          if (!outline) throw new AppError(ErrorCode.OUTLINE_NOT_FOUND, 'No outline for chapter ' + chapterNo, 404)
          const chapter = await continuationChapterGenerator.generate(projectId, chapterNo, outline)
          await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
          await projectRepository.update(projectId, { lastGeneratedChapterNo: chapterNo })
          // Auto review + polish
          await this.reviewChapter(projectId, chapterNo)
          await this.polishChapter(projectId, chapterNo)
          return await chapterRepository.findByProjectAndNo(projectId, chapterNo)
        }

        // Chapter 1: use V1 flow
        const chapter = await chapterGenerator.generate(projectId, chapterNo)
        await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
        await projectRepository.update(projectId, { lastGeneratedChapterNo: chapterNo })
        return chapter
      } catch (e) {
        if (!(e instanceof AppError) || e.code !== ErrorCode.INVALID_PROJECT_STATE) {
          await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
        }
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  async reviewChapter(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, 'reviewChapter')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      // Allow retry from CHAPTER_REVIEWING (stuck/interrupted) or re-review from CHAPTER_REVIEWED
      if (project.status !== 'CHAPTER_REVIEWING') {
        ProjectStateGuard.assertTransition(project.status, 'CHAPTER_REVIEWING', 'reviewChapter')
      }
      await projectRepository.updateStatus(projectId, 'CHAPTER_REVIEWING', 'CHAPTER_REVIEWING')
      try {
        return await reviewGenerator.generate(projectId, chapterNo)
      } catch (e) {
        await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  async polishChapter(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, 'polishChapter')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      // Allow retry from CHAPTER_POLISHING (stuck/interrupted) in addition to normal CHAPTER_REVIEWED
      if (project.status !== 'CHAPTER_POLISHING') {
        ProjectStateGuard.assertTransition(project.status, 'CHAPTER_POLISHING', 'polishChapter')
      }
      await projectRepository.updateStatus(projectId, 'CHAPTER_POLISHING', 'CHAPTER_POLISHING')
      try {
        return await polishGenerator.generate(projectId, chapterNo)
      } catch (e) {
        await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  // ─── Chapter acceptance & post-processing ──────────────────────────

  async acceptChapter(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, 'acceptChapter')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_POLISHED'], 'acceptChapter')

      const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (chapter?.polishedContent) {
        await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.polishedContent, status: 'FINAL' })
      }

      // Transition to CHAPTER_POST_PROCESSING
      await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSING', 'CHAPTER_POST_PROCESSING')
      let pipelineResult: any = null
      try {
        pipelineResult = await this.postProcessAcceptedChapter(projectId, chapterNo)
        // Post-processing succeeded: POST_PROCESSING → POST_PROCESSED → READY_FOR_NEXT_CHAPTER
        await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSED', 'CHAPTER_POST_PROCESSED')
        await projectRepository.updateStatus(projectId, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
        await projectRepository.update(projectId, { lastAcceptedChapterNo: chapterNo })
      } catch (e) {
        logger.error('Post-processing failed for chapter ' + chapterNo + ': ' + String(e))
        await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSING_FAILED', 'CHAPTER_POST_PROCESSING_FAILED')
      }
      return { pipelineResult }
    } finally {
      projectLock.release(projectId)
    }
  }

  async acceptOriginalChapter(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, 'acceptOriginalChapter')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_REVIEWED', 'CHAPTER_POLISHED', 'CHAPTER_POLISHING'], 'acceptOriginalChapter')

      const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (chapter?.content) {
        await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.content, status: 'FINAL' })
      }

      // Transition to CHAPTER_POST_PROCESSING
      await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSING', 'CHAPTER_POST_PROCESSING')
      try {
        await this.postProcessAcceptedChapter(projectId, chapterNo)
        await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSED', 'CHAPTER_POST_PROCESSED')
        await projectRepository.updateStatus(projectId, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
        await projectRepository.update(projectId, { lastAcceptedChapterNo: chapterNo })
      } catch (e) {
        logger.error('Post-processing failed for chapter ' + chapterNo + ': ' + String(e))
        await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSING_FAILED', 'CHAPTER_POST_PROCESSING_FAILED')
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  async useOriginalAsFinal(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, 'useOriginalAsFinal')
    try {
      const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (!chapter) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Chapter not found', 404)
      if (chapter.content) {
        await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.content, status: 'FINAL' })
      }
      // Create version record for the original-as-final action
      await chapterVersionService.createVersion({
        projectId,
        chapterId: chapter.id,
        chapterNo,
        versionType: 'ORIGINAL_AS_FINAL',
        content: chapter.content,
        changeReason: 'Original content used as final',
      })
      return chapterRepository.findByProjectAndNo(projectId, chapterNo)
    } finally {
      projectLock.release(projectId)
    }
  }

  // ─── Post-processing pipeline ──────────────────────────────────────

  async postProcessAcceptedChapter(projectId: string, chapterNo: number) {
    logger.info('Post-processing chapter ' + chapterNo + ' for project ' + projectId)

    // Run the full 9-step memory pipeline
    const pipelineResult = await memoryPipelineService.runAfterChapterAccepted({ projectId, chapterNo })

    // Run experience evaluation
    try {
      await experienceEvaluationService.evaluateChapter({ projectId, chapterNo })
      logger.info('Experience evaluation completed for chapter ' + chapterNo)
    } catch (e) {
      logger.warn('Experience evaluation failed for chapter ' + chapterNo + ': ' + String(e))
      pipelineResult.errors.push('ExperienceEvaluation: ' + String(e))
    }

    // Update tension curve
    try {
      await tensionCurveService.createOrUpdatePoint({ projectId, chapterNo })
      logger.info('Tension curve updated for chapter ' + chapterNo)
    } catch (e) {
      logger.warn('Tension curve update failed for chapter ' + chapterNo + ': ' + String(e))
      pipelineResult.errors.push('TensionCurve: ' + String(e))
    }

    // If all core pipeline steps failed, throw
    const coreStepCount = 9
    const coreFailures = pipelineResult.errors.filter(e =>
      !e.startsWith('ExperienceEvaluation') && !e.startsWith('TensionCurve')
    )
    if (coreFailures.length >= coreStepCount) {
      throw new Error('All core post-processing steps failed: ' + coreFailures.join('; '))
    }

    return pipelineResult
  }

  /**
   * Run a single post-processing step (for retry or selective re-generation).
   */
  async postProcessSingleStep(projectId: string, chapterNo: number, step: 'summary' | 'events' | 'characterStates' | 'foreshadowing') {
    switch (step) {
      case 'summary': return this.generateChapterSummary(projectId, chapterNo)
      case 'events': return this.extractStoryEvents(projectId, chapterNo)
      case 'characterStates': return this.updateCharacterStates(projectId, chapterNo)
      case 'foreshadowing': return this.trackForeshadowing(projectId, chapterNo)
      default: throw new AppError(ErrorCode.VALIDATION_ERROR, 'Invalid post-process step: ' + step, 400)
    }
  }

  async generateChapterSummary(projectId: string, chapterNo: number) { return chapterSummaryGenerator.generate(projectId, chapterNo) }
  async extractStoryEvents(projectId: string, chapterNo: number) { return storyEventExtractor.extract(projectId, chapterNo) }
  async updateCharacterStates(projectId: string, chapterNo: number) { return characterStateUpdater.update(projectId, chapterNo) }
  async trackForeshadowing(projectId: string, chapterNo: number) { return foreshadowingTracker.track(projectId, chapterNo) }

  // ─── Next chapter generation ───────────────────────────────────────

  async generateNextChapter(projectId: string, options?: { mode?: 'chapter' | 'scene' }) {
    projectLock.acquire(projectId, 'generateNextChapter')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'CHAPTER_GENERATING', 'generateNextChapter')
      await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATING', 'CHAPTER_GENERATING')

      const chapters = await chapterRepository.findByProjectId(projectId)
      const nextChapterNo = chapters.length > 0 ? Math.max(...chapters.map((c: any) => c.chapterNo)) + 1 : 1
      const outline = await outlineRepository.findByChapterNo(projectId, nextChapterNo)
      if (!outline) throw new AppError(ErrorCode.OUTLINE_NOT_FOUND, 'No outline for chapter ' + nextChapterNo, 404)

      try {
        let chapter: any

        if (options?.mode === 'scene') {
          // Scene mode: use V3.0 reactive generation loop
          const result = await reactiveGenerationLoop.generateChapterByScenes({
            projectId,
            chapterNo: nextChapterNo,
            options: { autoCompose: true },
          })
          chapter = await chapterRepository.findByProjectAndNo(projectId, nextChapterNo)
        } else {
          // Chapter mode: use continuation chapter generator with V2.5→V2→V1.5 fallback chain
          chapter = await continuationChapterGenerator.generate(projectId, nextChapterNo, outline)
        }

        await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
        await projectRepository.update(projectId, { lastGeneratedChapterNo: nextChapterNo })

        // Auto review + polish
        await this.reviewChapter(projectId, nextChapterNo)
        await this.polishChapter(projectId, nextChapterNo)
        return await chapterRepository.findByProjectAndNo(projectId, nextChapterNo)
      } catch (e) {
        if (!(e instanceof AppError)) {
          await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
          logger.error('Next chapter generation failed: ' + String(e))
        }
        throw e
      }
    } finally {
      projectLock.release(projectId)
    }
  }

  // ─── Batch generation ──────────────────────────────────────────────

  async batchGenerateChapters(projectId: string, count: 1 | 3 | 5, autoAcceptPolished: boolean, options?: { mode?: 'chapter' | 'scene' }) {
    if (![1, 3, 5].includes(count)) throw new AppError(ErrorCode.VALIDATION_ERROR, 'count must be 1, 3, or 5', 400)
    projectLock.acquire(projectId, 'batchGenerateChapters')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
      ProjectStateGuard.assertTransition(project.status, 'BATCH_GENERATING', 'batchGenerateChapters')
      await projectRepository.updateStatus(projectId, 'BATCH_GENERATING', 'BATCH_GENERATING')

      const generatedChapters = []
      for (let i = 0; i < count; i++) {
        try {
          // Each iteration: READY_FOR_NEXT_CHAPTER → generate → review → polish → accept → post-process
          await projectRepository.updateStatus(projectId, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
          const chapter = await this.generateNextChapter(projectId, options)
          if (!chapter) break
          if (autoAcceptPolished) {
            await this.acceptChapter(projectId, (chapter as any).chapterNo)
          } else {
            break // Can't continue batch without accepting — state won't be READY_FOR_NEXT_CHAPTER
          }
          generatedChapters.push(chapter)
        } catch (e) {
          logger.error('Batch generation failed at chapter ' + (i + 1) + ': ' + String(e))
          break // Stop on error, keep already-generated chapters
        }
      }

      // Ensure final state is READY_FOR_NEXT_CHAPTER if we have any generated chapters
      const finalProject = await projectRepository.findById(projectId)
      if (finalProject && finalProject.status !== 'READY_FOR_NEXT_CHAPTER' && generatedChapters.length > 0) {
        await projectRepository.updateStatus(projectId, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
      }
      return generatedChapters
    } finally {
      projectLock.release(projectId)
    }
  }

  // ─── Historical chapter operations ─────────────────────────────────

  async repolishHistoricalChapter(projectId: string, chapterNo: number) {
    projectLock.acquire(projectId, 'repolishHistoricalChapter')
    try {
      const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (!chapter) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Chapter not found', 404)

      // Save current content as version before re-polishing
      const currentContent = chapter.finalContent || chapter.polishedContent || chapter.content
      if (currentContent) {
        await chapterVersionService.createVersion({
          projectId,
          chapterId: chapter.id,
          chapterNo,
          versionType: 'BEFORE_REPOLISH',
          content: currentContent,
          changeReason: 'Before re-polishing historical chapter',
        })
      }

      const result = await this.polishChapter(projectId, chapterNo)

      // Save polished content as new version
      const updatedChapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (updatedChapter?.polishedContent) {
        await chapterVersionService.createVersion({
          projectId,
          chapterId: updatedChapter.id,
          chapterNo,
          versionType: 'REPOLISHED',
          content: updatedChapter.polishedContent,
          changeReason: 'Re-polished historical chapter',
        })
      }

      return result
    } finally {
      projectLock.release(projectId)
    }
  }

  // ─── Reset to stage ────────────────────────────────────────────────

  async resetToStage(projectId: string, targetStage: string) {
    projectLock.acquire(projectId, 'resetToStage')
    try {
      const project = await projectRepository.findById(projectId)
      if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

      // Use transaction for atomic data cleanup + status change
      await prisma.$transaction(async (tx) => {
        // Clean up downstream data based on target stage
        // When resetting to a stage, remove all data that was generated AFTER that stage
        const stageOrder = [
          'INIT', 'CONCEPT_GENERATING', 'CONCEPT_GENERATED', 'CONCEPT_SELECTED',
          'SETTING_GENERATING', 'SETTING_GENERATED', 'CHARACTER_GENERATING', 'CHARACTER_GENERATED',
          'OUTLINE_GENERATING', 'OUTLINE_GENERATED',
          'CHAPTER_GENERATING', 'CHAPTER_GENERATED', 'CHAPTER_REVIEWING', 'CHAPTER_REVIEWED',
          'CHAPTER_POLISHING', 'CHAPTER_POLISHED', 'CHAPTER_POST_PROCESSING',
          'CHAPTER_POST_PROCESSED', 'READY_FOR_NEXT_CHAPTER',
        ]
        const targetIndex = stageOrder.indexOf(targetStage)

        // If resetting before chapter stage, delete all chapter-related data
        if (targetIndex < stageOrder.indexOf('CHAPTER_GENERATING')) {
          // Delete scene data
          await tx.sceneStatePatch.deleteMany({ where: { projectId } })
          await tx.sceneRepair.deleteMany({ where: { projectId } })
          await tx.sceneValidation.deleteMany({ where: { projectId } })
          await tx.sceneDraft.deleteMany({ where: { projectId } })
          await tx.scenePlan.deleteMany({ where: { projectId } })
          await tx.sceneLoopRun.deleteMany({ where: { projectId } })
          await tx.chapterComposition.deleteMany({ where: { projectId } })
          // Delete memory data
          await tx.stateSnapshot.deleteMany({ where: { projectId } })
          await tx.liveStateCache.deleteMany({ where: { projectId } })
          await tx.temporalState.deleteMany({ where: { projectId } })
          await tx.foreshadowingItem.deleteMany({ where: { projectId } })
          await tx.characterState.deleteMany({ where: { projectId } })
          await tx.eventLog.deleteMany({ where: { projectId } })
          await tx.storyEvent.deleteMany({ where: { projectId } })
          await tx.chapterSummary.deleteMany({ where: { projectId } })
          await tx.chapterVersion.deleteMany({ where: { projectId } })
          await tx.chapterReview.deleteMany({ where: { projectId } })
          await tx.novelChapter.deleteMany({ where: { projectId } })
          // Delete experience evaluations and tension curve
          await tx.experienceEvaluation.deleteMany({ where: { projectId } })
          await tx.tensionCurvePoint.deleteMany({ where: { projectId } })
        }

        // If resetting before outline stage, also delete outlines
        if (targetIndex < stageOrder.indexOf('OUTLINE_GENERATING')) {
          await tx.novelOutline.deleteMany({ where: { projectId } })
        }

        // If resetting before character stage, also delete characters
        if (targetIndex < stageOrder.indexOf('CHARACTER_GENERATING')) {
          await tx.characterCard.deleteMany({ where: { projectId } })
        }

        // If resetting before setting stage, also delete world setting
        if (targetIndex < stageOrder.indexOf('SETTING_GENERATING')) {
          await tx.worldSetting.deleteMany({ where: { projectId } })
        }

        // If resetting before concept selection, also delete concepts
        if (targetIndex < stageOrder.indexOf('CONCEPT_SELECTED')) {
          await tx.novelConcept.deleteMany({ where: { projectId } })
        }

        // Update project status
        await tx.novelProject.update({
          where: { id: projectId },
          data: { status: targetStage, currentStage: targetStage },
        })
      })

      return projectRepository.findById(projectId)
    } finally {
      projectLock.release(projectId)
    }
  }

  // ─── Workflow recovery ─────────────────────────────────────────────

  /**
   * If the project is in a recoverable status (e.g., FAILED or stuck in an intermediate state),
   * attempt to recover it to a valid status based on existing data.
   */
  private async preserveRecoverableStatus(projectId: string, error: any): Promise<void> {
    try {
      const recovery = await workflowRecoveryService.inferProjectStatus(projectId)
      if (recovery.recoverable && recovery.inferredStatus !== 'FAILED') {
        logger.warn('Preserving recoverable status for project ' + projectId + ': ' + recovery.inferredStatus + ' (' + recovery.reason + ')')
        await projectRepository.update(projectId, { status: recovery.inferredStatus, currentStage: recovery.inferredStatus })
      } else {
        await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      }
    } catch (recoveryError) {
      logger.error('Recovery also failed for project ' + projectId + ': ' + String(recoveryError))
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
    }
  }

  // ─── Test utility ──────────────────────────────────────────────────

  async runMvpFlow(projectId: string) {
    await this.generateConcepts(projectId)
    const concepts = await conceptRepository.findByProjectId(projectId)
    const firstConcept = concepts[0]
    if (!firstConcept) throw new AppError(ErrorCode.CONCEPT_NOT_FOUND, 'No concepts generated', 404)
    await this.selectConcept(projectId, firstConcept.id)
    await this.generateSetting(projectId)
    await this.generateCharacters(projectId)
    await this.generateOutline(projectId)
    await this.generateChapter(projectId, 1)
    await this.reviewChapter(projectId, 1)
    await this.polishChapter(projectId, 1)
    await this.acceptChapter(projectId, 1)
  }
}

export const orchestrator = new NovelOrchestrator()
