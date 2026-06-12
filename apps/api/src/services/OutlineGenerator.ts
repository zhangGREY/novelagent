import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { outlineRepository } from '../repositories/OutlineRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'

const DEFAULT_BATCH_SIZE = 30
const OUTLINE_LLM_BATCH = 10
const MAX_FILL_ATTEMPTS = 4

function normalizeOutline(projectId: string, outline: any, fallbackChapterNo: number) {
  const chapterNo = Number(outline?.chapterNo || fallbackChapterNo)
  return {
    volumeNo: Number(outline?.volumeNo || Math.ceil(chapterNo / 10)),
    chapterNo,
    chapterTitle: String(outline?.chapterTitle || `第${chapterNo}章`),
    chapterGoal: outline?.chapterGoal ? String(outline.chapterGoal) : undefined,
    mainEvent: outline?.mainEvent ? String(outline.mainEvent) : undefined,
    conflict: outline?.conflict ? String(outline.conflict) : undefined,
    characterChange: outline?.characterChange ? String(outline.characterChange) : undefined,
    foreshadowing: outline?.foreshadowing ? String(outline.foreshadowing) : undefined,
    hook: outline?.hook ? String(outline.hook) : undefined,
    expectedWordCount: outline?.expectedWordCount ? Number(outline.expectedWordCount) : 2500,
    tensionLevel: outline?.tensionLevel ? Number(outline.tensionLevel) : undefined,
    coolPointType: outline?.coolPointType ? String(outline.coolPointType) : undefined,
    rawResponse: outline?.rawResponse,
  }
}

function requestedRange(existingChapterNos: Set<number>, startChapterNo: number, endChapterNo: number) {
  const missing: number[] = []
  for (let chapterNo = startChapterNo; chapterNo <= endChapterNo; chapterNo += 1) {
    if (!existingChapterNos.has(chapterNo)) missing.push(chapterNo)
  }
  return {
    missing,
    nextStartChapterNo: missing[0],
    nextCount: missing.length,
  }
}

export class OutlineGenerator {
  async generate(projectId: string) {
    await projectRepository.updateStatus(projectId, 'OUTLINE_GENERATING', 'OUTLINE_GENERATING')
    try {
      await this.fillOutlineRange(projectId, 1, DEFAULT_BATCH_SIZE, 'outline')
      await projectRepository.updateStatus(projectId, 'OUTLINE_GENERATED', 'OUTLINE_GENERATED')
      return outlineRepository.findByProjectId(projectId)
    } catch (e) {
      if (!(e instanceof AppError)) {
        await projectRepository.updateStatus(projectId, 'FAILED')
        logger.error('Outline generation failed', { error: String(e) })
      }
      throw e
    }
  }

  async extend(projectId: string, input: { startChapterNo?: number; count?: number } = {}) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

    const requestedCount = Math.min(Math.max(Number(input.count || DEFAULT_BATCH_SIZE), 1), 100)
    const existingOutlines = await outlineRepository.findByProjectId(projectId)
    const maxOutlineChapterNo = existingOutlines.reduce((max: number, outline: any) => Math.max(max, Number(outline.chapterNo || 0)), 0)
    const startChapterNo = input.startChapterNo && Number(input.startChapterNo) > 0
      ? Number(input.startChapterNo)
      : maxOutlineChapterNo + 1

    if (startChapterNo <= 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'startChapterNo must be positive', 400)
    }

    const stageEndChapterNo = Math.ceil(startChapterNo / DEFAULT_BATCH_SIZE) * DEFAULT_BATCH_SIZE
    const count = startChapterNo <= maxOutlineChapterNo + 1
      ? Math.min(requestedCount, stageEndChapterNo - startChapterNo + 1)
      : requestedCount
    const endChapterNo = startChapterNo + count - 1
    await this.fillOutlineRange(projectId, startChapterNo, count, 'outline_extend')
    const outlines = await outlineRepository.findByProjectId(projectId)
    return outlines.filter((outline: any) => Number(outline.chapterNo) >= startChapterNo && Number(outline.chapterNo) <= endChapterNo)
  }

  private async fillOutlineRange(projectId: string, startChapterNo: number, count: number, preferredStage: 'outline' | 'outline_extend') {
    const endChapterNo = startChapterNo + count - 1
    let existingOutlines = await outlineRepository.findByProjectId(projectId)
    let existingChapterNos = new Set(existingOutlines.map((outline: any) => Number(outline.chapterNo)))

    // Split into smaller LLM batches to avoid timeout/truncation
    const llmBatchSize = OUTLINE_LLM_BATCH
    let batchStart = startChapterNo
    while (batchStart <= endChapterNo) {
      const missingState = requestedRange(existingChapterNos, batchStart, Math.min(batchStart + llmBatchSize - 1, endChapterNo))
      if (missingState.missing.length === 0) {
        batchStart += llmBatchSize
        continue
      }

      const requestedStart = missingState.nextStartChapterNo
      const requestedCount = missingState.nextCount
      const stage = preferredStage === 'outline' && requestedStart === 1 ? 'outline' : 'outline_extend'
      let attempts = 0
      let generatedAny = false

      while (attempts < MAX_FILL_ATTEMPTS && !generatedAny) {
        attempts += 1
        try {
          const generated = await this.generateOutlineBatch(projectId, stage, requestedStart, requestedCount, existingOutlines)

          const usable = generated
            .map((outline: any, index: number) => normalizeOutline(projectId, outline, requestedStart + index))
            .filter((outline: any) => outline.chapterNo >= requestedStart && outline.chapterNo <= endChapterNo)
            .filter((outline: any) => missingState.missing.includes(outline.chapterNo))
            .sort((a: any, b: any) => a.chapterNo - b.chapterNo)

          if (usable.length > 0) {
            await outlineRepository.upsertMany(projectId, usable)
            existingOutlines = await outlineRepository.findByProjectId(projectId)
            existingChapterNos = new Set(existingOutlines.map((outline: any) => Number(outline.chapterNo)))
            generatedAny = true
          }
        } catch (e) {
          if (attempts >= MAX_FILL_ATTEMPTS) {
            throw e
          }
          logger.warn(`Outline batch attempt ${attempts} failed, retrying...`, { error: String(e) })
        }
      }

      batchStart += llmBatchSize
    }

    // Final check for missing chapters
    const finalMissing = requestedRange(existingChapterNos, startChapterNo, endChapterNo)
    if (finalMissing.missing.length > 0) {
      throw new AppError(
        ErrorCode.LLM_JSON_PARSE_FAILED,
        `AI 大纲只补齐到 ${count - finalMissing.missing.length}/${count} 章，仍缺第 ${finalMissing.missing.slice(0, 8).join(', ')} 章，请重试扩展大纲。`,
        500,
      )
    }
  }

  private async generateOutlineBatch(
    projectId: string,
    stage: 'outline' | 'outline_extend',
    startChapterNo: number,
    count: number,
    existingOutlines: any[],
  ) {
    const ctx = await contextBuilder.buildOutlineContext(projectId)
    const prompt = stage === 'outline'
      ? promptService.render('outline', {
          genre: ctx.project.genre,
          style: ctx.project.style,
          lengthType: ctx.project.lengthType,
          selectedConcept: JSON.stringify(ctx.selectedConcept),
          worldSetting: JSON.stringify(ctx.worldSetting),
          characters: JSON.stringify(ctx.characters),
          personalPreferences: ctx.personalPreferences,
          genreGuidance: ctx.genreGuidance,
          rhythmGuidance: ctx.rhythmGuidance,
          constraints: ctx.constraints.map((c: any) => c.content).join('\n') || '无',
          startChapterNo: String(startChapterNo),
          count: String(count),
        })
      : await this.renderExtendPrompt(projectId, ctx, startChapterNo, count, existingOutlines)

    const result = await llmClient.generate({ stage, prompt })
    const parsed = parseAndFixJson(result.rawText)
    if (!parsed.success || !(parsed.parsed as any)?.outlines) {
      await aiLogRepository.create({
        projectId,
        stage,
        prompt,
        rawResponse: result.rawText,
        success: false,
        errorMessage: 'JSON parse failed',
        modelName: result.modelName,
        provider: result.provider,
        durationMs: result.durationMs,
      })
      if (stage === 'outline') await projectRepository.updateStatus(projectId, 'FAILED')
      throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
    }

    const outlines = Array.isArray((parsed.parsed as any).outlines) ? (parsed.parsed as any).outlines : []
    await aiLogRepository.create({
      projectId,
      stage,
      prompt,
      rawResponse: result.rawText,
      parsedResult: JSON.stringify(outlines),
      success: true,
      modelName: result.modelName,
      provider: result.provider,
      durationMs: result.durationMs,
    })
    return outlines
  }

  private async renderExtendPrompt(projectId: string, ctx: any, startChapterNo: number, count: number, existingOutlines: any[]) {
    const [recentSummaries, openForeshadowing] = await Promise.all([
      chapterSummaryRepository.findByProject(projectId, { orderBy: 'desc', take: 8 }),
      foreshadowingRepository.findOpenByProject(projectId, 20),
    ])
    return promptService.render('outline_extend', {
      genre: ctx.project.genre,
      style: ctx.project.style,
      lengthType: ctx.project.lengthType,
      selectedConcept: JSON.stringify(ctx.selectedConcept),
      worldSetting: JSON.stringify(ctx.worldSetting),
      characters: JSON.stringify(ctx.characters),
      recentOutlines: JSON.stringify(existingOutlines.slice(-10)),
      recentSummaries: JSON.stringify([...recentSummaries].reverse()),
      openForeshadowing: JSON.stringify(openForeshadowing),
      personalPreferences: ctx.personalPreferences,
      genreGuidance: ctx.genreGuidance,
      rhythmGuidance: ctx.rhythmGuidance,
      startChapterNo: String(startChapterNo),
      count: String(count),
    })
  }
}

export const outlineGenerator = new OutlineGenerator()
