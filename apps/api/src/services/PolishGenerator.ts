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

export class PolishGenerator {
  async generate(projectId: string, chapterNo: number) {
    await projectRepository.updateStatus(projectId, 'CHAPTER_POLISHING', 'CHAPTER_POLISHING')
    try {
      const ctx = await contextBuilder.buildPolishContext(projectId, chapterNo)
      const prompt = promptService.render('polish', {
        chapterContent: ctx.chapterContent,
        reviewResult: JSON.stringify(ctx.reviewResult),
        worldSetting: JSON.stringify(ctx.worldSetting),
        characters: JSON.stringify(ctx.characters),
        constraints: ctx.constraints.map((c: any) => c.content).join('；') || '无',
        chapterNo: String(chapterNo),
      })
      const result = await llmClient.generate({ stage: 'polish', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage: 'polish', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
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
        changeReason: 'Chapter polished',
      })
      await aiLogRepository.create({ projectId, stage: 'polish', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHAPTER_POLISHED', 'CHAPTER_POLISHED')
    } catch (e) {
      if (!(e instanceof AppError)) { await projectRepository.updateStatus(projectId, 'FAILED'); logger.error('Polish generation failed', { error: String(e) }) }
      throw e
    }
  }
}

export const polishGenerator = new PolishGenerator()
