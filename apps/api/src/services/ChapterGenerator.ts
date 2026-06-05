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

export class ChapterGenerator {
  async generate(projectId: string, chapterNo: number) {
    await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATING', 'CHAPTER_GENERATING')
    try {
      const ctx = await contextBuilder.buildChapterContext(projectId, chapterNo)
      const prompt = promptService.render('chapter', {
        project: ctx.project.genre + '/' + ctx.project.style,
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        worldSettingSummary: JSON.stringify(ctx.worldSetting)?.substring(0, 500),
        characterSummary: JSON.stringify(ctx.characters)?.substring(0, 500),
        currentOutline: JSON.stringify(ctx.currentOutline),
        constraints: ctx.constraints.map((c: any) => c.content).join('；') || '无',
        chapterNo: String(chapterNo),
      })
      const result = await llmClient.generate({ stage: 'chapter', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage: 'chapter', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const data = parsed.parsed as any
      const chapter = await chapterRepository.create({ projectId, chapterNo, title: data.title || '第' + chapterNo + '章', content: data.content || '', wordCount: data.wordCount || 0, rawResponse: result.rawText, status: 'CHAPTER_GENERATED' })
      await chapterVersionService.createVersion({
        projectId,
        chapterId: chapter.id,
        chapterNo,
        versionType: 'GENERATED',
        title: chapter.title,
        content: chapter.content,
        changeReason: 'Chapter generated',
      })
      await aiLogRepository.create({ projectId, stage: 'chapter', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
    } catch (e) {
      if (!(e instanceof AppError)) { await projectRepository.updateStatus(projectId, 'FAILED'); logger.error('Chapter generation failed', { error: String(e) }) }
      throw e
    }
  }
}

export const chapterGenerator = new ChapterGenerator()
