import { contextBuilder, buildPersonalPreferencesText, resolveGenreGuidance } from './ContextBuilder'
import { promptService } from './PromptService'
import { llmClient } from './LLMClient'
import { parseAndFixJson } from '../utils/jsonParser'
import { chapterRepository } from '../repositories/ChapterRepository'
import { chapterVersionService } from './ChapterVersionService'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

export class ContinuationChapterGenerator {
  /**
   * Generate a continuation chapter (chapter 2+) with context from previous chapters.
   * Handles the context building fallback chain (V2.5 -> V2 -> V1.5),
   * prompt variable construction, LLM call, JSON parsing, and chapter creation.
   */
  async generate(projectId: string, chapterNo: number, outline: any): Promise<any> {
    let ctx: any
    let promptTemplate = 'continuation_chapter'
    try {
      ctx = await contextBuilder.buildChapterContextV25({ projectId, chapterNo })
      promptTemplate = 'continuation_chapter_v2'
      logger.info('Using ContextBuilder V2.5 for chapter ' + chapterNo)
    } catch (e) {
      logger.warn('ContextBuilder V2.5 failed, trying V2: ' + String(e))
      try {
        ctx = await contextBuilder.buildChapterContextV2({ projectId, chapterNo })
        promptTemplate = 'continuation_chapter_v2'
        logger.info('Using ContextBuilder V2 for chapter ' + chapterNo)
      } catch (e2) {
        logger.warn('ContextBuilder V2 failed, falling back to V1.5: ' + String(e2))
        ctx = await contextBuilder.buildContinuationChapterContext(projectId, chapterNo)
      }
    }

    const isV2 = promptTemplate === 'continuation_chapter_v2'
    const projectGenre = ctx.project?.genre || (ctx.projectInfo ? String(ctx.projectInfo).split('/')[0] : '')
    const projectStyle = ctx.project?.style || (ctx.projectInfo ? String(ctx.projectInfo).split('/')[1] : '')
    const projectLengthType = ctx.project?.lengthType || '中篇'
    const promptVars: any = isV2 ? {
      genre: projectGenre,
      style: projectStyle,
      lengthType: projectLengthType,
      selectedConcept: JSON.stringify(ctx.selectedConcept),
      temporalState: JSON.stringify(ctx.temporalState),
      latestSnapshotSection: ctx.latestSnapshot ? '【最近快照】\n' + JSON.stringify(ctx.latestSnapshot) : '',
      recentChapterSummaries: JSON.stringify(ctx.recentChapterSummaries || ctx.recentSummaries),
      importantEvents: JSON.stringify(ctx.importantEvents),
      relatedEventsSection: (ctx.relatedEvents && ctx.relatedEvents.length > 0) ? '【关联事件】\n' + JSON.stringify(ctx.relatedEvents) : '',
      characterStates: JSON.stringify(ctx.characterStates || ctx.latestCharacterStates),
      activeForeshadowing: JSON.stringify(ctx.activeForeshadowing || ctx.openForeshadowing),
      currentOutline: JSON.stringify(ctx.currentOutline),
      personalPreferences: buildPersonalPreferencesText(ctx.project ? (ctx.project as any).preferences : null),
      genreGuidance: resolveGenreGuidance(projectGenre),
      constraints: (ctx.constraints || []).map((c: any) => c.content).join('\n') || '',
      chapterNo: String(chapterNo),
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
      genre: ctx.project.genre,
      style: ctx.project.style,
      lengthType: ctx.project.lengthType,
      selectedConcept: JSON.stringify(ctx.selectedConcept),
      worldSetting: JSON.stringify(ctx.worldSetting),
      coreCharacters: JSON.stringify(ctx.coreCharacters),
      latestCharacterStates: JSON.stringify(ctx.latestCharacterStates),
      recentSummaries: JSON.stringify(ctx.recentSummaries),
      importantEvents: JSON.stringify(ctx.importantEvents),
      openForeshadowing: JSON.stringify(ctx.openForeshadowing),
      previousChapterEnding: ctx.previousChapterEnding || '',
      currentOutline: JSON.stringify(ctx.currentOutline),
      personalPreferences: buildPersonalPreferencesText((ctx.project as any).preferences),
      genreGuidance: resolveGenreGuidance(ctx.project.genre),
      constraints: ctx.constraints.map((c: any) => c.content).join('\n') || '',
      chapterNo: String(chapterNo),
    }

    const prompt = promptService.render(promptTemplate, promptVars)
    const result = await llmClient.generate({ stage: isV2 ? 'continuation_chapter_v2' : 'continuation_chapter', prompt })
    const parsed = parseAndFixJson(result.rawText)
    if (!parsed.success) {
      await aiLogRepository.create({
        projectId,
        stage: isV2 ? 'continuation_chapter_v2' : 'continuation_chapter',
        prompt,
        rawResponse: result.rawText,
        success: false,
        errorMessage: 'JSON parse failed',
        modelName: result.modelName,
        provider: result.provider,
        durationMs: result.durationMs,
      })
      throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'Continuation chapter output parse failed')
    }

    const data = parsed.parsed as any
    const chapter = await chapterRepository.create({
      projectId,
      chapterNo,
      title: data.title || ('Chapter ' + chapterNo),
      content: data.content || '',
      wordCount: data.wordCount || 0,
      rawResponse: result.rawText,
      status: 'CHAPTER_GENERATED',
    })

    await chapterVersionService.createVersion({
      projectId,
      chapterId: chapter.id,
      chapterNo,
      versionType: 'GENERATED',
      title: chapter.title,
      content: chapter.content,
      changeReason: 'Continuation chapter generated',
    })

    await aiLogRepository.create({
      projectId,
      stage: isV2 && ctx.contextMeta?.builderVersion === '2.5' ? 'continuation_chapter_v25' : isV2 ? 'continuation_chapter_v2' : 'continuation_chapter',
      prompt,
      rawResponse: result.rawText,
      parsedResult: JSON.stringify(data),
      success: true,
      modelName: result.modelName,
      provider: result.provider,
      durationMs: result.durationMs,
    })

    return chapter
  }
}

export const continuationChapterGenerator = new ContinuationChapterGenerator()
