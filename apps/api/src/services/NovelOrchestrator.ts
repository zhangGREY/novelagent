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
import { projectRepository } from '../repositories/ProjectRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { conceptRepository } from '../repositories/ConceptRepository'
import { outlineRepository } from '../repositories/OutlineRepository'
import { ProjectStateGuard } from './ProjectStateGuard'
import { AppError, ErrorCode } from '../utils/errors'
import { logger } from '../utils/logger'
import { contextBuilder } from './ContextBuilder'
import { promptService } from './PromptService'
import { llmClient } from './LLMClient'
import { parseAndFixJson } from '../utils/jsonParser'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { memoryPipelineService } from './MemoryPipelineService'
import { chapterVersionService } from './ChapterVersionService'
import { experienceEvaluationService, tensionCurveService } from './V25KnowledgeServices'
import { reactiveGenerationLoop } from './scene/V30SceneServices'
import { workflowRecoveryService } from './WorkflowRecoveryService'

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
   const project = await projectRepository.findById(projectId)
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   ProjectStateGuard.assertProjectInStatus(project, ['OUTLINE_GENERATED', 'READY_FOR_NEXT_CHAPTER'], 'generateChapter')
   try {
     if (options.mode === 'scene') {
       const sceneResult = await reactiveGenerationLoop.generateChapterByScenes({
         projectId,
         chapterNo,
         options: { forceReplan: true, autoCompose: true },
       })
       const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
       return { chapter, sceneResult }
     }
     // For chapter 2+, use continuation context (summaries, events, character states, foreshadowing)
     if (chapterNo > 1) {
       return await this.generateNextChapter(projectId)
     }
     return await chapterGenerator.generate(projectId, chapterNo)
   } catch (e) { await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED'); throw e }
 }

  async reviewChapter(projectId: string, chapterNo: number) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_GENERATED'], 'reviewChapter')
    try { return await reviewGenerator.generate(projectId, chapterNo) } catch (e) { await this.preserveRecoverableStatus(projectId); throw e }
  }

  async polishChapter(projectId: string, chapterNo: number) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_REVIEWED', 'CHAPTER_POLISHED'], 'polishChapter')
    try { return await polishGenerator.generate(projectId, chapterNo) } catch (e) { await this.preserveRecoverableStatus(projectId); throw e }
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
     await projectRepository.updateStatus(projectId, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
     await projectRepository.update(projectId, { lastAcceptedChapterNo: chapterNo })
   } catch (e) {
     logger.error('Memory pipeline failed for chapter ' + chapterNo + ': ' + String(e))
     await projectRepository.updateStatus(projectId, 'CHAPTER_POST_PROCESSING_FAILED', 'CHAPTER_POST_PROCESSING_FAILED')
   }
   return { pipelineResult }
 }

 async acceptChapter(projectId: string, chapterNo: number) {
   const project = await projectRepository.findById(projectId)
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_POLISHED'], 'acceptChapter')
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (chapter?.polishedContent) {
     await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.polishedContent, status: 'FINAL' })
   }
   return this.runAcceptedChapterPostProcess(projectId, chapterNo)
 }

 async acceptOriginalChapter(projectId: string, chapterNo: number) {
   const project = await projectRepository.findById(projectId)
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_REVIEWED', 'CHAPTER_POLISHED'], 'acceptOriginalChapter')
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (!chapter?.content) throw new AppError(ErrorCode.VALIDATION_ERROR, 'No original content, cannot accept directly')
   await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.content, status: 'FINAL' })
   return this.runAcceptedChapterPostProcess(projectId, chapterNo)
 }
 async useOriginalAsFinal(projectId: string, chapterNo: number) {
   const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
   if (!chapter?.content) throw new AppError(ErrorCode.VALIDATION_ERROR, 'No original content, cannot switch final draft')
   await chapterRepository.update(projectId, chapterNo, { finalContent: chapter.content, status: 'FINAL' })
   await chapterVersionService.createVersion({
     projectId,
     chapterId: chapter.id,
     chapterNo,
     versionType: 'RESTORED',
     title: chapter.title,
     content: chapter.content,
     changeReason: 'Switched to original as final because polished review scored lower',
     source: 'use_original_final',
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
  async generateNextChapter(projectId: string, options: { autoReviewAndPolish?: boolean } = {}) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['READY_FOR_NEXT_CHAPTER'], 'generateNextChapter')
    const chapters = await chapterRepository.findByProjectId(projectId)
    const nextChapterNo = chapters.length > 0 ? Math.max(...chapters.map((c: any) => c.chapterNo)) + 1 : 1
    const outline = await outlineRepository.findByChapterNo(projectId, nextChapterNo)
    if (!outline) throw new AppError(ErrorCode.OUTLINE_NOT_FOUND, 'No outline for chapter ' + nextChapterNo, 404)
    await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATING', 'CHAPTER_GENERATING')
    try {
      let ctx: any
      let promptTemplate = 'continuation_chapter'
      try {
        ctx = await contextBuilder.buildChapterContextV25({ projectId, chapterNo: nextChapterNo })
        promptTemplate = 'continuation_chapter_v2'
        logger.info('Using ContextBuilder V2.5 for chapter ' + nextChapterNo)
      } catch (e) {
        logger.warn('ContextBuilder V2.5 failed, trying V2: ' + String(e))
        try {
          ctx = await contextBuilder.buildChapterContextV2({ projectId, chapterNo: nextChapterNo })
          promptTemplate = 'continuation_chapter_v2'
          logger.info('Using ContextBuilder V2 for chapter ' + nextChapterNo)
        } catch (e2) {
          logger.warn('ContextBuilder V2 failed, falling back to V1.5: ' + String(e2))
          ctx = await contextBuilder.buildContinuationChapterContext(projectId, nextChapterNo)
        }
      }
      const isV2 = promptTemplate === 'continuation_chapter_v2'
      const promptVars: any = isV2 ? {
        projectInfo: ctx.projectInfo || (ctx.project?.genre + '/' + ctx.project?.style),
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        temporalState: JSON.stringify(ctx.temporalState),
        latestSnapshotSection: ctx.latestSnapshot ? '銆愭渶杩戝揩鐓с€慭n' + JSON.stringify(ctx.latestSnapshot) : '',
        recentChapterSummaries: JSON.stringify(ctx.recentChapterSummaries || ctx.recentSummaries),
        importantEvents: JSON.stringify(ctx.importantEvents),
        relatedEventsSection: (ctx.relatedEvents && ctx.relatedEvents.length > 0) ? '銆愬叧鑱斾簨浠躲€慭n' + JSON.stringify(ctx.relatedEvents) : '',
        characterStates: JSON.stringify(ctx.characterStates || ctx.latestCharacterStates),
        activeForeshadowing: JSON.stringify(ctx.activeForeshadowing || ctx.openForeshadowing),
        currentOutline: JSON.stringify(ctx.currentOutline),
        constraints: (ctx.constraints || []).map((c: any) => c.content).join('\n') || '',
        chapterNo: String(nextChapterNo),
        knowledgeContext: JSON.stringify({
          knowledgeEntries: ctx.knowledgeEntries || [],
          genreRules: ctx.genreRules || [],
          writingTemplates: ctx.writingTemplates || [],
          styleCorpus: ctx.styleCorpus || [],
          experienceRules: ctx.experienceRules || [],
          tensionAnalysis: ctx.tensionAnalysis,
          retrievalMeta: ctx.retrievalMeta,
        }),
      } : {
        project: ctx.project.genre + '/' + ctx.project.style,
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        worldSetting: JSON.stringify(ctx.worldSetting)?.substring(0, 500),
        coreCharacters: JSON.stringify(ctx.coreCharacters)?.substring(0, 500),
        latestCharacterStates: JSON.stringify(ctx.latestCharacterStates)?.substring(0, 500),
        recentSummaries: JSON.stringify(ctx.recentSummaries)?.substring(0, 500),
        importantEvents: JSON.stringify(ctx.importantEvents)?.substring(0, 500),
        openForeshadowing: JSON.stringify(ctx.openForeshadowing)?.substring(0, 500),
        previousChapterEnding: ctx.previousChapterEnding || '',
        currentOutline: JSON.stringify(ctx.currentOutline),
        constraints: ctx.constraints.map((c: any) => c.content).join('\n') || '',
        chapterNo: String(nextChapterNo),
      }
      const prompt = promptService.render(promptTemplate, promptVars)
      const result = await llmClient.generate({ stage: isV2 ? 'continuation_chapter_v2' : 'continuation_chapter', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage: isV2 ? 'continuation_chapter_v2' : 'continuation_chapter', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await this.preserveRecoverableStatus(projectId)
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'Continuation chapter output parse failed')
      }
      const data = parsed.parsed as any
      const chapter = await chapterRepository.create({ projectId, chapterNo: nextChapterNo, title: data.title || ('Chapter ' + nextChapterNo), content: data.content || '', wordCount: data.wordCount || 0, rawResponse: result.rawText, status: 'CHAPTER_GENERATED' })
      await chapterVersionService.createVersion({
        projectId,
        chapterId: chapter.id,
        chapterNo: nextChapterNo,
        versionType: 'GENERATED',
        title: chapter.title,
        content: chapter.content,
        changeReason: 'Continuation chapter generated',
      })
      await aiLogRepository.create({ projectId, stage: isV2 && ctx.contextMeta?.builderVersion === '2.5' ? 'continuation_chapter_v25' : isV2 ? 'continuation_chapter_v2' : 'continuation_chapter', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
      await projectRepository.update(projectId, { lastGeneratedChapterNo: nextChapterNo })
      if (options.autoReviewAndPolish) {
        await this.reviewChapter(projectId, nextChapterNo)
        await this.polishChapter(projectId, nextChapterNo)
      }
      return await chapterRepository.findByProjectAndNo(projectId, nextChapterNo)
    } catch (e) {
      if (!(e instanceof AppError)) { await this.preserveRecoverableStatus(projectId); logger.error('Next chapter generation failed: ' + String(e)) }
      throw e
    }
  }

  async batchGenerateChapters(projectId: string, count: 1 | 3 | 5, autoAcceptPolished: boolean) {
    if (![1, 3, 5].includes(count)) throw new AppError(ErrorCode.VALIDATION_ERROR, 'count must be 1, 3, or 5', 400)
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['READY_FOR_NEXT_CHAPTER'], 'batchGenerateChapters')
    const generatedChapters = []
    for (let i = 0; i < count; i++) {
      const chapter = await this.generateNextChapter(projectId, { autoReviewAndPolish: true })
      if (!chapter) break
      if (autoAcceptPolished) { await this.acceptChapter(projectId, chapter.chapterNo) } else { break }
      generatedChapters.push(chapter)
    }
    return generatedChapters
  }

 async postProcessAcceptedChapter(projectId: string, chapterNo: number) {
   logger.info('Post-processing chapter ' + chapterNo + ' for project ' + projectId)
   const failures: string[] = []
   try { await this.generateChapterSummary(projectId, chapterNo) } catch (e) { const msg = 'Summary: ' + String(e); failures.push(msg); logger.warn(msg) }
   try { await this.extractStoryEvents(projectId, chapterNo) } catch (e) { const msg = 'Events: ' + String(e); failures.push(msg); logger.warn(msg) }
   try { await this.updateCharacterStates(projectId, chapterNo) } catch (e) { const msg = 'CharacterState: ' + String(e); failures.push(msg); logger.warn(msg) }
   try { await this.trackForeshadowing(projectId, chapterNo) } catch (e) { const msg = 'Foreshadowing: ' + String(e); failures.push(msg); logger.warn(msg) }
   if (failures.length === 4) {
     throw new Error('All post-processing steps failed: ' + failures.join('; '))
   }
 }

  async generateChapterSummary(projectId: string, chapterNo: number) { return chapterSummaryGenerator.generate(projectId, chapterNo) }
  async extractStoryEvents(projectId: string, chapterNo: number) { return storyEventExtractor.extract(projectId, chapterNo) }
  async updateCharacterStates(projectId: string, chapterNo: number) { return characterStateUpdater.update(projectId, chapterNo) }
  async trackForeshadowing(projectId: string, chapterNo: number) { return foreshadowingTracker.track(projectId, chapterNo) }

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
