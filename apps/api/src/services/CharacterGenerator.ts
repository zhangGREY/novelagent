import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { characterRepository } from '../repositories/CharacterRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

export class CharacterGenerator {
  async generate(projectId: string) {
    await projectRepository.updateStatus(projectId, 'CHARACTER_GENERATING', 'CHARACTER_GENERATING')
    try {
      const ctx = await contextBuilder.buildCharacterContext(projectId)
      const prompt = promptService.render('character', {
        project: ctx.project.genre + '/' + ctx.project.style,
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        worldSetting: JSON.stringify(ctx.worldSetting),
        constraints: ctx.constraints.map((c: any) => c.content).join('；') || '无',
      })
      const result = await llmClient.generate({ stage: 'character', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success || !(parsed.parsed as any)?.characters) {
        await aiLogRepository.create({ projectId, stage: 'character', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const rawChars = (parsed.parsed as any).characters
      // Stringify relationship field for SQLite String column
      const characters = rawChars.map((c: any) => ({
        ...c,
        relationship: c.relationship ? JSON.stringify(c.relationship) : null,
      }))
      await characterRepository.createMany(projectId, characters)
      await aiLogRepository.create({ projectId, stage: 'character', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(characters), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHARACTER_GENERATED', 'CHARACTER_GENERATED')
    } catch (e) {
      if (!(e instanceof AppError)) { await projectRepository.updateStatus(projectId, 'FAILED'); logger.error('Character generation failed', { error: String(e) }) }
      throw e
    }
  }
}

export const characterGenerator = new CharacterGenerator()