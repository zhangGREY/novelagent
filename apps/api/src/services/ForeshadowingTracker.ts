import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { chapterRepository } from '../repositories/ChapterRepository'

export class ForeshadowingTracker {
  async track(projectId: string, chapterNo: number) {
    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
    if (!chapter?.finalContent && !chapter?.polishedContent && !chapter?.content) {
      throw new Error('Chapter content not found for foreshadowing tracking')
    }
    const content = chapter.finalContent || chapter.polishedContent || chapter.content

    const openItems = await foreshadowingRepository.findOpenByProject(projectId)
    const openSummary = openItems.map(f =>
      '[ID:' + f.id + '] 第' + f.createdChapterNo + '章: ' + f.content + ' (重要度:' + f.importance + ')'
    ).join('\n')

    const prompt = promptService.render('foreshadowing', {
      openForeshadowing: openSummary || '暂无未回收伏笔',
      chapterContent: content.substring(0, 8000),
    })

    const result = await llmClient.generate({ stage: 'foreshadowing', prompt })
    const parsed = parseAndFixJson(result.rawText)

    if (!parsed.success) {
      await aiLogRepository.create({
        projectId, stage: 'foreshadowing', prompt,
        rawResponse: result.rawText, success: false,
        errorMessage: 'JSON parse failed', modelName: result.modelName,
        provider: result.provider, durationMs: result.durationMs,
      })
      throw new Error('Foreshadowing JSON parse failed')
    }

    const data = parsed.parsed as any

    const newItems = (data.newItems || []).map((item: any) => ({
      content: item.content || '',
      purpose: item.purpose || null,
      relatedCharacters: JSON.stringify(item.relatedCharacters || []),
      relatedEvents: JSON.stringify(item.relatedEvents || []),
      expectedResolveChapterNo: item.expectedResolveChapterNo || null,
      importance: item.importance || 3,
      status: 'OPEN',
    }))
    if (newItems.length > 0) {
      await foreshadowingRepository.createMany(projectId, chapterNo, newItems)
    }

    // Hybrid matching: try id first, fall back to content matching
    for (const resolved of (data.resolvedItems || [])) {
      let matched = false
      // Try by id first
      if (resolved.id) {
        try {
          await foreshadowingRepository.markResolved(resolved.id, chapterNo)
          matched = true
          logger.info('Foreshadowing resolved by id: ' + resolved.id)
        } catch {
          logger.warn('Failed to mark foreshadowing resolved by id: ' + resolved.id)
        }
      }
      // Fall back to content matching if id match failed or no id provided
      if (!matched && resolved.content) {
        const openMatch = openItems.find(f => f.content === resolved.content || f.content.includes(resolved.content) || resolved.content.includes(f.content))
        if (openMatch) {
          try {
            await foreshadowingRepository.markResolved(openMatch.id, chapterNo)
            matched = true
            logger.info('Foreshadowing resolved by content match: ' + openMatch.id)
          } catch {
            logger.warn('Failed to mark foreshadowing resolved by content match: ' + openMatch.id)
          }
        }
      }
      if (!matched && resolved.content) {
        logger.warn('Could not match resolved foreshadowing item: ' + resolved.content)
      }
    }

    await aiLogRepository.create({
      projectId, stage: 'foreshadowing', prompt,
      rawResponse: result.rawText, parsedResult: JSON.stringify(data),
      success: true, modelName: result.modelName,
      provider: result.provider, durationMs: result.durationMs,
    })

    return data
  }
}

export const foreshadowingTracker = new ForeshadowingTracker()