import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { settingRepository } from '../repositories/SettingRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

const JSON_FIELDS = ['cultivationLevels','geography','factions','resources','rules','forbiddenRules']

export class SettingGenerator {
  async generate(projectId: string) {
    await projectRepository.updateStatus(projectId, 'SETTING_GENERATING', 'SETTING_GENERATING')
    try {
      await settingRepository.deleteByProjectId(projectId)
      const ctx = await contextBuilder.buildSettingContext(projectId)
      const prompt = promptService.render('setting', {
        genre: ctx.project.genre, style: ctx.project.style, lengthType: ctx.project.lengthType,
        selectedConcept: JSON.stringify(ctx.selectedConcept),
        personalPreferences: ctx.personalPreferences,
        genreGuidance: ctx.genreGuidance,
        constraints: ctx.constraints.map((c: any) => c.content).join('；') || '无',
      })
      const result = await llmClient.generate({ stage: 'setting', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success) {
        await aiLogRepository.create({ projectId, stage: 'setting', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const data = parsed.parsed as any
      // Stringify JSON fields for SQLite String columns
      const dbData: any = { projectId, worldview: data.worldview, rawResponse: result.rawText }
      for (const key of ['powerSystem','conflictSource']) {
        if (data[key]) dbData[key] = data[key]
      }
      for (const key of JSON_FIELDS) {
        if (data[key]) dbData[key] = JSON.stringify(data[key])
      }
      await settingRepository.create(dbData)
      await aiLogRepository.create({ projectId, stage: 'setting', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'SETTING_GENERATED', 'SETTING_GENERATED')
    } catch (e) {
      if (!(e instanceof AppError)) { await projectRepository.updateStatus(projectId, 'FAILED'); logger.error('Setting generation failed', { error: String(e) }) }
      throw e
    }
  }
}

export const settingGenerator = new SettingGenerator()