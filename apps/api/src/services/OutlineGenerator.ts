import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { outlineRepository } from '../repositories/OutlineRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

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
}

export const outlineGenerator = new OutlineGenerator()