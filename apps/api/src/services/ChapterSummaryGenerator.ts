import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { parseAndFixJson } from '../utils/jsonParser'
import { logger } from '../utils/logger'
import { prisma } from '../lib/prisma'

export class ChapterSummaryGenerator {
  async generate(projectId: string, chapterNo: number) {
    const chapter = await prisma.novelChapter.findUnique({
      where: { projectId_chapterNo: { projectId, chapterNo } },
    })
    if (!chapter?.finalContent && !chapter?.polishedContent && !chapter?.content) {
      throw new Error('Chapter content not found for summary generation')
    }
    const content = chapter.finalContent || chapter.polishedContent || chapter.content

    const prompt = promptService.render('chapter_summary', {
      chapterContent: content.substring(0, 8000),
    })

    const result = await llmClient.generate({ stage: 'chapter_summary', prompt })
    const parsed = parseAndFixJson(result.rawText)

    if (!parsed.success) {
      await aiLogRepository.create({
        projectId, stage: 'chapter_summary', prompt,
        rawResponse: result.rawText, success: false,
        errorMessage: 'JSON parse failed', modelName: result.modelName,
        provider: result.provider, durationMs: result.durationMs,
      })
      throw new Error('Chapter summary JSON parse failed')
    }

    const data = parsed.parsed as any
    const summaryData = {
      title: chapter.title,
      summary: data.summary || '',
      keyEvents: JSON.stringify(data.keyEvents || []),
      characterChanges: JSON.stringify(data.characterChanges || []),
      newClues: JSON.stringify(data.newClues || []),
      newForeshadowing: JSON.stringify(data.newForeshadowing || []),
      resolvedForeshadowing: JSON.stringify(data.resolvedForeshadowing || []),
      unresolvedConflicts: JSON.stringify(data.unresolvedConflicts || []),
      nextChapterHint: data.nextChapterHint || null,
      rawResponse: result.rawText,
    }

    await chapterSummaryRepository.upsert(projectId, chapterNo, summaryData)
    await aiLogRepository.create({
      projectId, stage: 'chapter_summary', prompt,
      rawResponse: result.rawText, parsedResult: JSON.stringify(data),
      success: true, modelName: result.modelName,
      provider: result.provider, durationMs: result.durationMs,
    })

    return data
  }
}

export const chapterSummaryGenerator = new ChapterSummaryGenerator()