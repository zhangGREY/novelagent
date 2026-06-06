import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { outlineRepository } from '../repositories/OutlineRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'
import { prisma } from '../lib/prisma'

export class OutlineGenerator {
  async generate(projectId: string) {
    await projectRepository.updateStatus(projectId, 'OUTLINE_GENERATING', 'OUTLINE_GENERATING')
    try {
      const ctx = await contextBuilder.buildOutlineContext(projectId)
      const prompt = promptService.render('outline', {
        project: ctx.project.genre + '/' + ctx.project.style,
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        worldSetting: JSON.stringify(ctx.worldSetting),
        characters: JSON.stringify(ctx.characters),
        constraints: ctx.constraints.map((c: any) => c.content).join('；') || '无',
      })
      const result = await llmClient.generate({ stage: 'outline', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success || !(parsed.parsed as any)?.outlines) {
        await aiLogRepository.create({ projectId, stage: 'outline', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const outlines = (parsed.parsed as any).outlines
      await outlineRepository.createMany(projectId, outlines)
      await aiLogRepository.create({ projectId, stage: 'outline', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(outlines), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'OUTLINE_GENERATED', 'OUTLINE_GENERATED')
    } catch (e) {
      if (!(e instanceof AppError)) { await projectRepository.updateStatus(projectId, 'FAILED'); logger.error('Outline generation failed', { error: String(e) }) }
      throw e
    }
  }

  async extend(projectId: string, input: { startChapterNo?: number; count?: number } = {}) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    const count = Math.min(Math.max(Number(input.count || 30), 1), 100)
    const existingOutlines = await outlineRepository.findByProjectId(projectId)
    const maxOutlineChapterNo = existingOutlines.reduce((max: number, outline: any) => Math.max(max, outline.chapterNo), 0)
    const startChapterNo = input.startChapterNo && input.startChapterNo > 0 ? Number(input.startChapterNo) : maxOutlineChapterNo + 1
    if (startChapterNo <= maxOutlineChapterNo) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'startChapterNo must be greater than existing max outline chapter ' + maxOutlineChapterNo, 400)
    }

    const [recentSummaries, openForeshadowing] = await Promise.all([
      prisma.chapterSummary.findMany({
        where: { projectId },
        orderBy: { chapterNo: 'desc' },
        take: 8,
      }),
      prisma.foreshadowingItem.findMany({
        where: { projectId, status: 'OPEN' },
        orderBy: [{ importance: 'desc' }, { createdChapterNo: 'asc' }],
        take: 20,
      }),
    ])
    const recentOutlines = existingOutlines.slice(-10)
    const ctx = await contextBuilder.buildOutlineContext(projectId)
    const prompt = promptService.render('outline_extend', {
      project: JSON.stringify({
        title: ctx.project.title,
        genre: ctx.project.genre,
        style: ctx.project.style,
        lengthType: ctx.project.lengthType,
        startChapterNo,
        count,
      }),
      selectedConcept: JSON.stringify(ctx.selectedConcept),
      worldSetting: JSON.stringify(ctx.worldSetting),
      characters: JSON.stringify(ctx.characters),
      recentOutlines: JSON.stringify(recentOutlines),
      recentSummaries: JSON.stringify([...recentSummaries].reverse()),
      openForeshadowing: JSON.stringify(openForeshadowing),
      startChapterNo: String(startChapterNo),
      count: String(count),
    })
    const result = await llmClient.generate({ stage: 'outline_extend', prompt })
    const parsed = parseAndFixJson(result.rawText)
    if (!parsed.success || !(parsed.parsed as any)?.outlines) {
      await aiLogRepository.create({ projectId, stage: 'outline_extend', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
    }

    const outlines = ((parsed.parsed as any).outlines || [])
      .map((outline: any, index: number) => ({
        ...outline,
        chapterNo: Number(outline.chapterNo || startChapterNo + index),
        volumeNo: Number(outline.volumeNo || Math.ceil((startChapterNo + index) / 10)),
        expectedWordCount: outline.expectedWordCount ? Number(outline.expectedWordCount) : 2500,
      }))
      .filter((outline: any) => outline.chapterNo >= startChapterNo)
      .sort((a: any, b: any) => a.chapterNo - b.chapterNo)
      .slice(0, count)

    if (outlines.length === 0) throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 未返回可用大纲')
    await outlineRepository.upsertMany(projectId, outlines)
    await aiLogRepository.create({ projectId, stage: 'outline_extend', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(outlines), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
    return outlines
  }
}

export const outlineGenerator = new OutlineGenerator()
