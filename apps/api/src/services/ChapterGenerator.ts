import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder, buildPersonalPreferencesText, resolveGenreGuidance } from './ContextBuilder'
import { chapterRepository } from '../repositories/ChapterRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { chapterVersionRepository } from '../repositories/ChapterVersionRepository'
import { prisma } from '../lib/prisma'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'
import { chapterVersionService } from './ChapterVersionService'

export class ChapterGenerator {
  async generate(projectId: string, chapterNo: number) {
    await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATING', 'CHAPTER_GENERATING')
    try {
      let ctx: any
      let useV25 = false
      try {
        ctx = await contextBuilder.buildChapterContextV25({ projectId, chapterNo })
        useV25 = true
      } catch (e) {
        logger.warn('ContextBuilder V2.5 failed for chapter ' + chapterNo + ', falling back to base context: ' + String(e))
        ctx = await contextBuilder.buildChapterContext(projectId, chapterNo)
      }

      const prompt = promptService.render('chapter', {
        genre: ctx.project ? ctx.project.genre : '',
        style: ctx.project ? ctx.project.style : '',
        lengthType: ctx.project ? ctx.project.lengthType : '',
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        worldSetting: JSON.stringify(ctx.worldSetting),
        characters: JSON.stringify(ctx.characters || ctx.characterStates),
        currentOutline: JSON.stringify(ctx.currentOutline),
        personalPreferences: buildPersonalPreferencesText(ctx.project ? (ctx.project as any).preferences : null),
        genreGuidance: resolveGenreGuidance(ctx.project ? ctx.project.genre : ''),
        constraints: (ctx.constraints || []).map((c: any) => c.content).join('\n') || '',
        chapterNo: String(chapterNo),
        knowledgeContext: JSON.stringify({
          knowledgeEntries: ctx.knowledgeEntries || [],
          genreRules: ctx.genreRules || [],
          writingTemplates: ctx.writingTemplates || [],
          styleCorpus: ctx.styleCorpus || [],
          experienceRules: ctx.experienceRules || [],
          tensionAnalysis: ctx.tensionAnalysis,
        }),
      })
      const result = await llmClient.generate({ stage: 'chapter', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage: 'chapter', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI output parse failed')
      }
      const data = parsed.parsed as any
      const chapter = await prisma.$transaction(async (tx) => {
        const created = await chapterRepository.create({
          projectId,
          chapterNo,
          title: data.title || ('第' + chapterNo + '章'),
          content: data.content || '',
          wordCount: data.wordCount || 0,
          rawResponse: result.rawText,
          status: 'CHAPTER_GENERATED',
        }, tx)
        await chapterVersionRepository.create({
          projectId,
          chapterId: created.id,
          chapterNo,
          versionType: 'GENERATED',
          title: created.title,
          content: created.content,
          changeReason: 'Chapter generated',
          versionNo: 1,
        }, tx)
        await aiLogRepository.create({ projectId, stage: useV25 ? 'chapter_v25' : 'chapter', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs }, tx)
        await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED', tx)
        return created
      })
    } catch (e) {
      if (!(e instanceof AppError)) {
        await projectRepository.updateStatus(projectId, 'FAILED')
        logger.error('Chapter generation failed', { error: String(e) })
      }
      throw e
    }
  }
}

export const chapterGenerator = new ChapterGenerator()
