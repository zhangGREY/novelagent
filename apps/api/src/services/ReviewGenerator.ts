import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { reviewRepository } from '../repositories/ReviewRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

const JSON_FIELDS = ['problems','suggestions','rewriteFocus']

export class ReviewGenerator {
  async generate(projectId: string, chapterNo: number) {
    await projectRepository.updateStatus(projectId, 'CHAPTER_REVIEWING', 'CHAPTER_REVIEWING')
    try {
      const ctx = await contextBuilder.buildReviewContext(projectId, chapterNo)
      const prompt = promptService.render('review', {
        chapterContent: ctx.chapterContent,
        currentOutline: JSON.stringify(ctx.currentOutline),
        worldSetting: JSON.stringify(ctx.worldSetting),
        characters: JSON.stringify(ctx.characters),
        constraints: ctx.constraints.map((c: any) => c.content).join('；') || '无',
      })
      const result = await llmClient.generate({ stage: 'review', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage: 'review', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const data = parsed.parsed as any
      const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (chapter) {
        // Flatten checks into individual fields, stringify JSON fields
        const dbData: any = {
          projectId, chapterId: chapter.id, overallScore: data.overallScore, rawResponse: result.rawText,
        }
        // Map checks to individual columns
        const checkMap: Record<string,string> = {
          characterConsistency: 'characterConsistency', worldConsistency: 'worldConsistency',
          plotLogic: 'plotLogic', rhythm: 'rhythm', conflictStrength: 'conflictStrength',
          sellingPointScore: 'sellingPointScore', foreshadowing: 'foreshadowing', endingHook: 'endingHook',
        }
        if (data.checks) {
          for (const [key, col] of Object.entries(checkMap)) {
            if (data.checks[key]) dbData[col] = JSON.stringify(data.checks[key])
          }
        }
        for (const key of JSON_FIELDS) {
          if (data[key]) dbData[key] = JSON.stringify(data[key])
        }
        await reviewRepository.create(dbData)
        await chapterRepository.update(projectId, chapterNo, { status: 'CHAPTER_REVIEWED' })
      }
      await aiLogRepository.create({ projectId, stage: 'review', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHAPTER_REVIEWED', 'CHAPTER_REVIEWED')
    } catch (e) {
      if (!(e instanceof AppError)) { await projectRepository.updateStatus(projectId, 'FAILED'); logger.error('Review generation failed', { error: String(e) }) }
      throw e
    }
  }
}

export const reviewGenerator = new ReviewGenerator()
