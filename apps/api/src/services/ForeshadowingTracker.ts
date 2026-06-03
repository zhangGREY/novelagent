import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { prisma } from '../lib/prisma'

export class ForeshadowingTracker {
  async track(projectId: string, chapterNo: number) {
    const chapter = await prisma.novelChapter.findUnique({
      where: { projectId_chapterNo: { projectId, chapterNo } },
    })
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
      expectedResolveChapterNo: item.expectedResolveChapterNo || null,
      importance: item.importance || 3,
      status: 'OPEN',
    }))
    if (newItems.length > 0) {
      await foreshadowingRepository.createMany(projectId, chapterNo, newItems)
    }

    for (const resolved of (data.resolvedItems || [])) {
      if (resolved.id) {
        try {
          await foreshadowingRepository.markResolved(resolved.id, chapterNo)
        } catch {
          logger.warn('Failed to mark foreshadowing resolved: ' + resolved.id)
        }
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