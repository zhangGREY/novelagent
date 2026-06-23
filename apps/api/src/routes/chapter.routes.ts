import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { chapterRepository } from '../repositories/ChapterRepository'
import { reviewRepository } from '../repositories/ReviewRepository'
import { reviewGenerator } from '../services/ReviewGenerator'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectIdParam, chapterNoParam, parseIntParam, generateChapterBody } from '../utils/routeSchemas'
import { parsePagination } from '../utils/pagination'

function parseJson(value: any, fallback: any = null) {
  if (!value) return fallback
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function toReviewDto(review: any) {
  if (!review) return null
  // If review already has a checks object (from parsedResult), use it directly
  if (review.checks && typeof review.checks === 'object') {
    return {
      id: review.id || null,
      chapterId: review.chapterId,
      overallScore: review.overallScore,
      checks: review.checks,
      problems: Array.isArray(review.problems) ? review.problems : parseJson(review.problems, []),
      suggestions: Array.isArray(review.suggestions) ? review.suggestions : parseJson(review.suggestions, []),
      rewriteFocus: Array.isArray(review.rewriteFocus) ? review.rewriteFocus : parseJson(review.rewriteFocus, []),
      reviewTarget: review.reviewTarget || 'original',
      createdAt: review.createdAt?.toISOString?.() || review.createdAt,
    }
  }
  // DB shape: individual columns with JSON strings
  return {
    id: review.id,
    chapterId: review.chapterId,
    overallScore: review.overallScore,
    checks: {
      characterConsistency: parseJson(review.characterConsistency),
      worldConsistency: parseJson(review.worldConsistency),
      plotLogic: parseJson(review.plotLogic),
      rhythm: parseJson(review.rhythm),
      conflictStrength: parseJson(review.conflictStrength),
      sellingPointScore: parseJson(review.sellingPointScore),
      foreshadowing: parseJson(review.foreshadowing),
      endingHook: parseJson(review.endingHook),
    },
    problems: parseJson(review.problems, []),
    suggestions: parseJson(review.suggestions, []),
    rewriteFocus: parseJson(review.rewriteFocus, []),
    reviewTarget: review.reviewTarget || 'original',
    createdAt: review.createdAt?.toISOString?.() || review.createdAt,
  }
}

export async function chapterRoutes(server: FastifyInstance) {
  server.post('/projects/:id/chapters/generate', { schema: { params: projectIdParam, body: generateChapterBody } }, async (request) => {
    const { id } = request.params as { id: string }
    const body = (request.body || {}) as { chapterNo?: number; mode?: 'chapter' | 'scene' }
    const chapterNo = body.chapterNo || 1
    if (body.mode === 'scene') {
      return { success: true, data: await orchestrator.generateChapter(id, chapterNo, { mode: 'scene' }) }
    }
    await orchestrator.generateChapter(id, chapterNo)
    const chapter = await chapterRepository.findByProjectAndNo(id, chapterNo)
    return { success: true, data: chapter }
  })

  server.get('/projects/:id/chapters', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const { page, limit } = parsePagination(request.query as Record<string, string | undefined>)
    const [chapters, total] = await Promise.all([
      chapterRepository.findByProjectId(id, { skip: (page - 1) * limit, take: limit, select: true }),
      chapterRepository.countByProjectId(id),
    ])
    return {
      success: true,
      data: chapters,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    }
  })

  server.get('/projects/:id/chapters/:chapterNo', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const chapter = await chapterRepository.findByProjectAndNo(id, parseIntParam(chapterNo, 'chapterNo'))
    return { success: true, data: chapter }
  })

  server.get('/projects/:id/chapters/:chapterNo/review-state', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    const chapter = await chapterRepository.findByProjectAndNo(id, no)
    const originalReview = chapter ? await reviewRepository.findByChapterId(chapter.id) : null
    const polishedLogs = await aiLogRepository.findPolishedReviewLogs(id)
    const polishedParsed = polishedLogs
      .map((log) => parseJson(log.parsedResult))
      .find((data) => data && Number(data.chapterNo) === no && data.reviewTarget === 'polished') || null
    return {
      success: true,
      data: {
        chapterNo: no,
        originalReview: toReviewDto(originalReview),
        polishedReview: polishedParsed ? toReviewDto({
          ...polishedParsed,
          id: polishedParsed.id || 'polished',
          chapterId: polishedParsed.chapterId || chapter?.id,
        }) : null,
      },
    }
  })

  server.post('/projects/:id/chapters/:chapterNo/review', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    await orchestrator.reviewChapter(id, no)
    const chapter = await chapterRepository.findByProjectAndNo(id, no)
    const review = chapter ? await reviewRepository.findByChapterId(chapter.id) : null
    return { success: true, data: { reviewed: true, review } }
  })

  server.post('/projects/:id/chapters/:chapterNo/review-polished', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    const review = await reviewGenerator.reviewPolished(id, no)
    return { success: true, data: { reviewed: true, review } }
  })

  server.post('/projects/:id/chapters/:chapterNo/polish', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    await orchestrator.polishChapter(id, no)
    const chapter = await chapterRepository.findByProjectAndNo(id, no)
    return { success: true, data: chapter }
  })

  server.post('/projects/:id/chapters/:chapterNo/accept', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    const result = await orchestrator.acceptChapter(id, no)
    return { success: true, data: result }
  })

  server.post('/projects/:id/chapters/:chapterNo/accept-original', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    const result = await orchestrator.acceptOriginalChapter(id, no)
    return { success: true, data: result }
  })

  server.post('/projects/:id/chapters/:chapterNo/use-original-final', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    const result = await orchestrator.useOriginalAsFinal(id, no)
    return { success: true, data: result }
  })

  server.post('/projects/:id/chapters/:chapterNo/repolish-historical', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseIntParam(chapterNo, 'chapterNo')
    const result = await orchestrator.repolishHistoricalChapter(id, no)
    return { success: true, data: result }
  })
}
