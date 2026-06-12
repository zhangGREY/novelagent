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
      await characterRepository.deleteByProjectId(projectId)
      const ctx = await contextBuilder.buildCharacterContext(projectId)
      const prompt = promptService.render('character', {
        genre: ctx.project.genre,
        style: ctx.project.style,
        lengthType: ctx.project.lengthType,
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        worldSetting: JSON.stringify(ctx.worldSetting),
        personalPreferences: ctx.personalPreferences,
        genreGuidance: ctx.genreGuidance,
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
      const characters = rawChars.map((c: any) => ({
        ...c,
        relationship: c.relationship ? JSON.stringify(c.relationship) : null,
        arcMilestones: c.arcMilestones ? JSON.stringify(c.arcMilestones) : null,
        signatureLines: c.signatureLines ? JSON.stringify(c.signatureLines) : null,
      }))
      await characterRepository.createMany(projectId, characters)
      await aiLogRepository.create({ projectId, stage: 'character', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(characters), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CHARACTER_GENERATED', 'CHARACTER_GENERATED')
    } catch (e) {
      if (!(e instanceof AppError)) { await projectRepository.updateStatus(projectId, 'FAILED'); logger.error('Character generation failed', { error: String(e) }) }
      throw e
    }
  }

  async generateSingle(projectId: string, requirement: string) {
    const ctx = await contextBuilder.buildCharacterContext(projectId)
    const existingCharacters = await characterRepository.findByProjectId(projectId)
    const prompt = promptService.render('character_generate_single', {
      genre: ctx.project.genre,
      style: ctx.project.style,
      selectedConcept: JSON.stringify(ctx.selectedConcept),
      worldSetting: JSON.stringify(ctx.worldSetting),
      existingCharacters: JSON.stringify(existingCharacters.map(c => ({ name: c.name, role: c.role, identity: c.identity }))),
      characterRequirement: requirement,
      personalPreferences: ctx.personalPreferences,
      genreGuidance: ctx.genreGuidance,
    })
    const result = await llmClient.generate({ stage: 'character', prompt })
    const parsed = parseAndFixJson(result.rawText)
    if (!parsed.success) {
      throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
    }
    const data = parsed.parsed as any
    const character = {
      ...data,
      relationship: data.relationship ? JSON.stringify(data.relationship) : null,
    }
    await characterRepository.create({ projectId, ...character })
    await aiLogRepository.create({ projectId, stage: 'character_generate_single', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(character), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
    return characterRepository.findByProjectId(projectId)
  }
}

export const characterGenerator = new CharacterGenerator()
