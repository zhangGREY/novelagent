import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { chapterRepository } from '../repositories/ChapterRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'
import { chapterVersionService } from './ChapterVersionService'

function buildKnowledgeContext(ctx: any) {
  return JSON.stringify({
    knowledgeEntries: ctx.knowledgeEntries || [],
    genreRules: ctx.genreRules || [],
    writingTemplates: ctx.writingTemplates || [],
    styleCorpus: ctx.styleCorpus || [],
    experienceRules: ctx.experienceRules || [],
    tensionAnalysis: ctx.tensionAnalysis,
    retrievalMeta: ctx.retrievalMeta,
  })
}

export class PolishGenerator {
  async generate(projectId: string, chapterNo: number) {
    await projectRepository.updateStatus(projectId, 'CHAPTER_POLISHING', 'CHAPTER_POLISHING')
    try {
      let ctx: any
      let stage = 'polish'
      let template = 'polish'
      try {
        ctx = await contextBuilder.buildPolishContextV25(projectId, chapterNo)
        stage = 'polish_v25'
        template = 'polish_v25'
      } catch (e) {
        logger.warn('ContextBuilder V2.5 polish failed, falling back to base polish context: ' + String(e))
        ctx = await contextBuilder.buildPolishContext(projectId, chapterNo)
      }
      const prompt = promptService.render(template, {
        chapterContent: ctx.chapterContent,
        reviewResult: JSON.stringify(ctx.reviewResult),
        worldSetting: JSON.stringify(ctx.worldSetting),
        characters: JSON.stringify(ctx.characters),
        constraints: ctx.constraints.map((c: any) => c.content).join('\n') || '无',
        chapterNo: String(chapterNo),
        knowledgeContext: buildKnowledgeContext(ctx),
      })
      const result = await llmClient.generate({ stage, prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage, prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const data = parsed.parsed as any
      const polishedContent = data.polishedContent || data.content || ''
      const chapter = await chapterRepository.update(projectId, chapterNo, { polishedContent, status: 'CHAPTER_POLISHED' })
      await chapterVersionService.createVersion({
        projectId,
        chapterId: chapter.id,
        chapterNo,
        versionType: 'POLISHED',
        title: chapter.title,
        content: polishedContent,
        changeReason: stage === 'polish_v25' ? 'Chapter polished with V2.5 knowledge context' : 'Chapter polished',
      })
      await aiLogRepository.create({ projectId, stage, prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHAPTER_POLISHED', 'CHAPTER_POLISHED')
    } catch (e) {
      if (!(e instanceof AppError)) {
        await projectRepository.updateStatus(projectId, 'FAILED')
        logger.error('Polish generation failed', { error: String(e) })
      }
      throw e
    }
  }
}

export const polishGenerator = new PolishGenerator()
