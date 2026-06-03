import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { prisma } from '../lib/prisma'

export class StoryEventExtractor {
  async extract(projectId: string, chapterNo: number) {
    const chapter = await prisma.novelChapter.findUnique({
      where: { projectId_chapterNo: { projectId, chapterNo } },
    })
    if (!chapter?.finalContent && !chapter?.polishedContent && !chapter?.content) {
      throw new Error('Chapter content not found for event extraction')
    }
    const content = chapter.finalContent || chapter.polishedContent || chapter.content

    const prompt = promptService.render('story_event', {
      chapterContent: content.substring(0, 8000),
    })

    const result = await llmClient.generate({ stage: 'story_event', prompt })
    const parsed = parseAndFixJson(result.rawText)

    if (!parsed.success) {
      await aiLogRepository.create({
        projectId, stage: 'story_event', prompt,
        rawResponse: result.rawText, success: false,
        errorMessage: 'JSON parse failed', modelName: result.modelName,
        provider: result.provider, durationMs: result.durationMs,
      })
      throw new Error('Story event JSON parse failed')
    }

    const data = parsed.parsed as any
    const events = (data.events || []).map((e: any) => ({
      eventType: e.eventType || 'OTHER',
      title: e.title || '',
      description: e.description || '',
      involvedCharacters: JSON.stringify(e.involvedCharacters || []),
      location: e.location || null,
      cause: e.cause || null,
      consequence: e.consequence || null,
      importance: e.importance || 3,
    }))

    await storyEventRepository.createMany(projectId, chapterNo, events)
    await aiLogRepository.create({
      projectId, stage: 'story_event', prompt,
      rawResponse: result.rawText, parsedResult: JSON.stringify(data),
      success: true, modelName: result.modelName,
      provider: result.provider, durationMs: result.durationMs,
    })

    return data
  }
}

export const storyEventExtractor = new StoryEventExtractor()