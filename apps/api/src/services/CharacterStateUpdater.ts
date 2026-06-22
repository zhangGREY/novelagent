import { prisma } from '../lib/prisma'
import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { chapterRepository } from '../repositories/ChapterRepository'

export class CharacterStateUpdater {
  async update(projectId: string, chapterNo: number) {
    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
    if (!chapter?.finalContent && !chapter?.polishedContent && !chapter?.content) {
      throw new Error('Chapter content not found for character state update')
    }
    const content = chapter.finalContent || chapter.polishedContent || chapter.content

    const currentStates = await characterStateRepository.findLatestStates(projectId)
    const statesSummary = currentStates.map(s =>
      s.characterName + ': 位置=' + (s.location || '未知') + ', 状态=' + (s.physicalStatus || '未知') + ', 修为=' + (s.powerLevel || '未知') + ', 目标=' + (s.currentGoal || '未知') + ', 情绪=' + (s.emotionalState || '未知')
    ).join('\n')

    const prompt = promptService.render('character_state', {
      currentCharacterStates: statesSummary || '暂无',
      chapterContent: content.substring(0, 8000),
    })

    const result = await llmClient.generate({ stage: 'character_state', prompt })
    const parsed = parseAndFixJson(result.rawText)

    if (!parsed.success) {
      await aiLogRepository.create({
        projectId, stage: 'character_state', prompt,
        rawResponse: result.rawText, success: false,
        errorMessage: 'JSON parse failed', modelName: result.modelName,
        provider: result.provider, durationMs: result.durationMs,
      })
      throw new Error('Character state JSON parse failed')
    }

    const data = parsed.parsed as any
    const states = (data.states || []).map((s: any) => ({
      characterName: s.characterName || '',
      characterId: null as string | null, // will be resolved below
      location: s.location || null,
      physicalStatus: s.physicalStatus || null,
      powerLevel: s.powerLevel || null,
      currentGoal: s.currentGoal || null,
      emotionalState: s.emotionalState || null,
      relationshipState: JSON.stringify(s.relationshipState || {}),
      knownSecrets: JSON.stringify(s.knownSecrets || []),
      injuriesOrLimits: JSON.stringify(s.injuriesOrLimits || []),
      recentActions: JSON.stringify(s.recentActions || []),
    }))

    // Resolve characterId from CharacterCard table
    for (const state of states) {
      if (state.characterName) {
        const character = await prisma.characterCard.findFirst({
          where: { projectId, name: state.characterName },
        })
        state.characterId = character?.id || null
      }
    }

    await characterStateRepository.createMany(projectId, chapterNo, states)
    await aiLogRepository.create({
      projectId, stage: 'character_state', prompt,
      rawResponse: result.rawText, parsedResult: JSON.stringify(data),
      success: true, modelName: result.modelName,
      provider: result.provider, durationMs: result.durationMs,
    })

    return data
  }
}

export const characterStateUpdater = new CharacterStateUpdater()