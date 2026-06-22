import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { ProjectStateGuard } from '../services/ProjectStateGuard'
import { AppError, ErrorCode } from '../utils/errors'
import { projectIdParam } from '../utils/routeSchemas'

export async function continuationRoutes(server: FastifyInstance) {
  // Generate next chapter (auto review + polish)
  server.post('/projects/:id/chapters/next', {
    schema: {
      params: projectIdParam,
      body: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['chapter', 'scene'] },
        },
      },
    },
  }, async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as { mode?: 'chapter' | 'scene' } | undefined
    const chapter = await orchestrator.generateNextChapter(id, body ? { mode: body.mode } : undefined)
    if (!chapter) throw new AppError(ErrorCode.POST_PROCESS_FAILED, 'Next chapter generation returned no result', 500)
    return { success: true, data: { chapterNo: (chapter as any).chapterNo, status: 'CHAPTER_POLISHED' } }
  })

  // Batch generate chapters
  server.post('/projects/:id/chapters/batch', {
    schema: {
      params: projectIdParam,
      body: {
        type: 'object',
        required: ['count'],
        properties: {
          count: { type: 'number', enum: [1, 3, 5] },
          autoAcceptPolished: { type: 'boolean', default: true },
          mode: { type: 'string', enum: ['chapter', 'scene'] },
        },
      },
    },
  }, async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as { count: number; autoAcceptPolished?: boolean; mode?: 'chapter' | 'scene' }
    const count = body.count as 1 | 3 | 5
    const autoAcceptPolished = body.autoAcceptPolished !== false
    const chapters = await orchestrator.batchGenerateChapters(id, count, autoAcceptPolished, body.mode ? { mode: body.mode } : undefined)
    return { success: true, data: chapters.map((c: any) => ({ chapterNo: c.chapterNo, status: 'FINAL' })) }
  })

  // Retry full post-processing for a chapter — uses projectRepository for proper state transitions
  server.post('/projects/:id/chapters/:chapterNo/post-process', { schema: { params: projectIdParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseInt(chapterNo)

    // Validate chapter is in FINAL status
    const chapter = await chapterRepository.findByProjectAndNo(id, no)
    if (!chapter || (chapter as any).status !== 'FINAL') {
      throw new AppError(ErrorCode.CHAPTER_NOT_ACCEPTED, 'Chapter not accepted yet', 400)
    }

    // Transition to POST_PROCESSING via state guard
    const project = await projectRepository.findById(id)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertTransition(project.status, 'CHAPTER_POST_PROCESSING', 'postProcess')
    await projectRepository.updateStatus(id, 'CHAPTER_POST_PROCESSING', 'CHAPTER_POST_PROCESSING')

    try {
      const result = await orchestrator.postProcessAcceptedChapter(id, no)
      await projectRepository.updateStatus(id, 'CHAPTER_POST_PROCESSED', 'CHAPTER_POST_PROCESSED')
      await projectRepository.updateStatus(id, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
      return { success: true, data: result }
    } catch (e) {
      await projectRepository.updateStatus(id, 'CHAPTER_POST_PROCESSING_FAILED', 'CHAPTER_POST_PROCESSING_FAILED')
      throw e
    }
  })

  // Single-step post-processing retry
  server.post('/projects/:id/chapters/:chapterNo/post-process/:step', {
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          chapterNo: { type: 'string' },
          step: { type: 'string', enum: ['summary', 'events', 'characterStates', 'foreshadowing'] },
        },
        required: ['id', 'chapterNo', 'step'],
      },
    },
  }, async (request) => {
    const { id, chapterNo, step } = request.params as { id: string; chapterNo: string; step: 'summary' | 'events' | 'characterStates' | 'foreshadowing' }
    const no = parseInt(chapterNo)
    const result = await orchestrator.postProcessSingleStep(id, no, step)
    return { success: true, data: result }
  })

  // Get allowed actions for a project (for frontend to show/hide buttons)
  server.get('/projects/:id/allowed-actions', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const project = await projectRepository.findById(id)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    const actions = ProjectStateGuard.getAllowedActions(project.status)
    const transitions = ProjectStateGuard.getAllowedTransitions(project.status)
    return { success: true, data: { actions, allowedTransitions: transitions, currentStatus: project.status } }
  })

  // Chapter summaries
  server.get('/projects/:id/summaries', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const summaries = await chapterSummaryRepository.findByProject(id)
    return { success: true, data: summaries }
  })

  server.get('/projects/:id/summaries/:chapterNo', { schema: { params: projectIdParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const summary = await chapterSummaryRepository.findByProjectAndChapter(id, parseInt(chapterNo))
    return { success: true, data: summary }
  })

  // Story events
  server.get('/projects/:id/events', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const query = request.query as { chapterNo?: string; eventType?: string; importance?: string }
    const filters: any = {}
    if (query.chapterNo) filters.chapterNo = parseInt(query.chapterNo)
    if (query.eventType) filters.eventType = query.eventType
    if (query.importance) filters.minImportance = parseInt(query.importance)
    const events = await storyEventRepository.findByProject(id, filters)
    return { success: true, data: events }
  })

  // Mark story event as resolved
  server.patch('/projects/:id/events/:eventId', {
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          eventId: { type: 'string' },
        },
        required: ['id', 'eventId'],
      },
      body: {
        type: 'object',
        properties: {
          isResolved: { type: 'boolean' },
        },
      },
    },
  }, async (request) => {
    const { id, eventId } = request.params as { id: string; eventId: string }
    const body = request.body as { isResolved?: boolean }
    const event = await storyEventRepository.findById(eventId)
    if (!event || event.projectId !== id) {
      throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Event not found', 404)
    }
    if (body.isResolved) {
      await storyEventRepository.markResolved(eventId)
    }
    const updated = await storyEventRepository.findById(eventId)
    return { success: true, data: updated }
  })

  // Character states
  server.get('/projects/:id/character-states', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const query = request.query as { characterName?: string }
    if (query.characterName) {
      const states = await characterStateRepository.findByCharacter(id, query.characterName)
      return { success: true, data: states }
    }
    const states = await characterStateRepository.findLatestStates(id)
    return { success: true, data: states }
  })

  // Foreshadowing
  server.get('/projects/:id/foreshadowing', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const query = request.query as { status?: string }
    if (query.status) {
      const items = await foreshadowingRepository.findByProject(id, { status: query.status })
      return { success: true, data: items }
    }
    const openItems = await foreshadowingRepository.findOpenByProject(id)
    const resolvedItems = await foreshadowingRepository.findByProject(id, { status: 'RESOLVED' })
    const abandonedItems = await foreshadowingRepository.findByProject(id, { status: 'ABANDONED' })
    return { success: true, data: [...openItems, ...resolvedItems, ...abandonedItems] }
  })

  // Update foreshadowing item status (mark as RESOLVED or ABANDONED)
  server.patch('/projects/:id/foreshadowing/:itemId', {
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          itemId: { type: 'string' },
        },
        required: ['id', 'itemId'],
      },
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['RESOLVED', 'ABANDONED', 'OPEN'] },
        },
      },
    },
  }, async (request) => {
    const { id, itemId } = request.params as { id: string; itemId: string }
    const body = request.body as { status: string }
    const item = await foreshadowingRepository.findById(itemId)
    if (!item || item.projectId !== id) {
      throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Foreshadowing item not found', 404)
    }
    const resolvedChapterNo = body.status === 'RESOLVED' ? item.createdChapterNo : undefined
    const updated = await foreshadowingRepository.updateStatus(itemId, body.status, resolvedChapterNo)
    return { success: true, data: updated }
  })
}
