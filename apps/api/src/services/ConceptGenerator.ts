import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { contextBuilder } from './ContextBuilder'
import { conceptRepository } from '../repositories/ConceptRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

export class ConceptGenerator {
  async generate(projectId: string) {
    await projectRepository.updateStatus(projectId, 'CONCEPT_GENERATING', 'CONCEPT_GENERATING')
    try {
      await conceptRepository.deactivateByProjectId(projectId)
      const ctx = await contextBuilder.buildConceptContext(projectId)
      const prompt = promptService.render('concept', {
        genre: ctx.project.genre,
        style: ctx.project.style,
        lengthType: ctx.project.lengthType,
        userSeedPrompt: ctx.project.userSeedPrompt || '无',
        constraints: ctx.constraints.map((c: any) => c.content).join('；') || '无',
        personalPreferences: ctx.personalPreferences,
        genreGuidance: ctx.genreGuidance,
        rhythmGuidance: ctx.rhythmGuidance,
      })
      const result = await llmClient.generate({ stage: 'concept', prompt })
      const parsed = parseAndFixJson(result.rawText)
      if (!parsed.success || !(parsed.parsed as any)?.concepts) {
        await aiLogRepository.create({ projectId, stage: 'concept', prompt, rawResponse: result.rawText, success: false, errorMessage: 'JSON parse failed', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
        await projectRepository.updateStatus(projectId, 'FAILED')
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, 'AI 输出解析失败')
      }
      const rawConcepts = (parsed.parsed as any).concepts
      // Flatten protagonist object to match schema fields
      const concepts = rawConcepts.map((c: any) => ({
        title: c.title,
        logline: c.logline,
        summary: c.summary,
        sellingPoint: c.sellingPoint,
        protagonistName: c.protagonist?.name || null,
        protagonistSetting: (c.protagonist?.identity || '') + ' · ' + (c.protagonist?.coreTrait || ''),
        coreHook: c.coreHook || null,
        goldenFinger: c.goldenFinger || null,
        worldHighlight: c.worldHighlight || null,
        mainConflict: c.mainConflict || null,
        rhythm: c.rhythm || null,
        recommendedReason: c.recommendedReason || null,
        targetAudience: c.targetAudience || null,
        differentiation: c.differentiation || null,
        riskFlags: c.riskFlags ? JSON.stringify(c.riskFlags) : null,
        rawResponse: JSON.stringify(c),
      }))
      const saved = await conceptRepository.createMany(projectId, concepts)
      await aiLogRepository.create({ projectId, stage: 'concept', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(concepts), success: true, modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
      await projectRepository.updateStatus(projectId, 'CONCEPT_GENERATED', 'CONCEPT_GENERATED')
      return saved
    } catch (e) {
      if (!(e instanceof AppError)) {
        await projectRepository.updateStatus(projectId, 'FAILED')
        logger.error('Concept generation failed', { error: String(e) })
      }
      throw e
    }
  }
}

export const conceptGenerator = new ConceptGenerator()