import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { reviewRepository } from '../repositories/ReviewRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { prisma } from '../lib/prisma'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

const JSON_FIELDS = ['problems', 'suggestions', 'rewriteFocus']
const REVIEW_CHECK_FIELDS = [
  'characterConsistency',
  'worldConsistency',
  'plotLogic',
  'rhythm',
  'conflictStrength',
  'sellingPointScore',
  'foreshadowing',
  'endingHook',
]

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

export class ReviewGenerator {
  async generate(projectId: string, chapterNo: number) {
    try {
      let ctx: any
      let stage = 'review'
      let template = 'review'
      try {
        ctx = await contextBuilder.buildReviewContextV25(projectId, chapterNo)
        stage = 'review_v25'
        template = 'review_v25'
      } catch (e) {
        logger.warn('ContextBuilder V2.5 review failed, falling back to base review context: ' + String(e))
        ctx = await contextBuilder.buildReviewContext(projectId, chapterNo)
      }
      let prompt = promptService.render(template, {
        chapterContent: ctx.chapterContent,
        currentOutline: JSON.stringify(ctx.currentOutline),
        worldSetting: JSON.stringify(ctx.worldSetting),
        characters: JSON.stringify(ctx.characters),
        constraints: ctx.constraints.map((c: any) => c.content).join('\n') || '无',
        knowledgeContext: buildKnowledgeContext(ctx),
      })
      const chapterMeta = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (chapterMeta?.generationMode === 'scene') {
        prompt += '\n\n【场景生成章节注释】本章节由多个场景拼接而成，每个场景有独立的场景目标。自检时请同时检查：场景间过渡是否自然、各场景核心事件是否保留、场景结构是否完整（SETUP → CONFLICT → COOL_POINT/HOOK）。'
      }
      const result = await llmClient.generate({ stage, prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage, prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const data = parsed.parsed as any
      const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
      if (chapter) {
        const dbData: any = {
          projectId,
          chapterId: chapter.id,
          overallScore: data.overallScore,
          rawResponse: result.rawText,
        }
        const checkMap: Record<string, string> = {
          characterConsistency: 'characterConsistency',
          worldConsistency: 'worldConsistency',
          plotLogic: 'plotLogic',
          rhythm: 'rhythm',
          conflictStrength: 'conflictStrength',
          sellingPointScore: 'sellingPointScore',
          foreshadowing: 'foreshadowing',
          endingHook: 'endingHook',
        }
        if (data.checks) {
          for (const [key, col] of Object.entries(checkMap)) {
            if (data.checks[key]) dbData[col] = JSON.stringify(data.checks[key])
          }
        } else {
          // LLM may return dimension scores at top level instead of nested under checks
          for (const [key, col] of Object.entries(checkMap)) {
            if (data[key]) dbData[col] = JSON.stringify(data[key])
          }
        }
        for (const key of JSON_FIELDS) {
          if (data[key]) dbData[key] = JSON.stringify(data[key])
        }
        await prisma.$transaction(async (tx) => {
          await reviewRepository.create(dbData, tx)
          await chapterRepository.update(projectId, chapterNo, { status: 'CHAPTER_REVIEWED' }, tx)
        })
      }
      await aiLogRepository.create({ projectId, stage, prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHAPTER_REVIEWED', 'CHAPTER_REVIEWED')
    } catch (e) {
      if (!(e instanceof AppError)) {
        await projectRepository.updateStatus(projectId, 'FAILED')
        logger.error('Review generation failed', { error: String(e) })
      }
      throw e
    }
  }

  async reviewPolished(projectId: string, chapterNo: number) {
    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
    if (!chapter) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Chapter not found', 404)
    if (!chapter.polishedContent) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, '当前章节还没有优化版，不能复检。')
    }

    let ctx: any
    let baseStage = 'review'
    let template = 'review'
    try {
      ctx = await contextBuilder.buildReviewContextV25(projectId, chapterNo)
      baseStage = 'review_v25'
      template = 'review_v25'
    } catch (e) {
      logger.warn('ContextBuilder V2.5 polished review failed, falling back to base review context: ' + String(e))
      ctx = await contextBuilder.buildReviewContext(projectId, chapterNo)
    }

    const prompt = promptService.render(template, {
      chapterContent: chapter.polishedContent,
      currentOutline: JSON.stringify(ctx.currentOutline),
      worldSetting: JSON.stringify(ctx.worldSetting),
      characters: JSON.stringify(ctx.characters),
      constraints: ctx.constraints.map((c: any) => c.content).join('\n') || '无',
      knowledgeContext: buildKnowledgeContext(ctx),
    })
    const logStage = baseStage === 'review_v25' ? 'review_polished_v25' : 'review_polished'
    const result = await llmClient.generate({ stage: baseStage, prompt })
    const parsed = parseAndFixJson(result.rawText)
    if (!parsed.success) {
      await aiLogRepository.create({ projectId, stage: logStage, prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
    }

    const data = parsed.parsed as any
    await aiLogRepository.create({
      projectId,
      stage: logStage,
      prompt,
      rawResponse: result.rawText,
      parsedResult: JSON.stringify({ ...data, reviewTarget: 'polished', chapterNo }),
      success: true,
      modelName: result.modelName,
      provider: result.provider,
      durationMs: result.durationMs,
    })
    return data
  }
}

export const reviewGenerator = new ReviewGenerator()
