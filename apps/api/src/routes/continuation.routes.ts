import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { AppError, ErrorCode } from '../utils/errors'
import { prisma } from '../lib/prisma'
import { memoryPipelineService } from '../services/MemoryPipelineService'
import { projectIdParam, chapterNoParam, parseIntParam } from '../utils/routeSchemas'

export async function continuationRoutes(server: FastifyInstance) {
 server.post('/projects/:id/chapters/next', { schema: { params: projectIdParam } }, async (request) => {
   const { id } = request.params as { id: string }
   const chapter = await orchestrator.generateNextChapter(id)
   if (!chapter) throw new AppError(ErrorCode.POST_PROCESS_FAILED, 'Next chapter generation returned no result', 500)
   return { success: true, data: { chapterNo: chapter.chapterNo, status: 'CHAPTER_GENERATED' } }
 })

  server.post('/projects/:id/chapters/batch', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as { count?: number; autoAcceptPolished?: boolean }
    const count = (body.count || 1) as 1 | 3 | 5
    const autoAcceptPolished = body.autoAcceptPolished !== false
    if (![1, 3, 5].includes(count)) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'count must be 1, 3, or 5', 400)
    }
    const chapters = await orchestrator.batchGenerateChapters(id, count, autoAcceptPolished)
    return { success: true, data: chapters.map((c: any) => ({ chapterNo: c.chapterNo, status: 'FINAL' })) }
  })

 server.post('/projects/:id/chapters/:chapterNo/post-process', { schema: { params: chapterNoParam } }, async (request) => {
   const { id, chapterNo } = request.params as { id: string; chapterNo: string }
   const no = parseIntParam(chapterNo, 'chapterNo')
   const chapter = await prisma.novelChapter.findUnique({
     where: { projectId_chapterNo: { projectId: id, chapterNo: no } },
   })
   if (!chapter || (chapter as any).status !== 'FINAL') {
     throw new AppError(ErrorCode.CHAPTER_NOT_ACCEPTED, 'Chapter not accepted yet', 400)
   }
   const project = await prisma.novelProject.findUnique({ where: { id } })
   if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
   await prisma.novelProject.update({ where: { id }, data: { status: 'CHAPTER_POST_PROCESSING', currentStage: 'CHAPTER_POST_PROCESSING' } })
   try {
     const pipelineResult = await memoryPipelineService.runAfterChapterAccepted({ projectId: id, chapterNo: no })
     if (pipelineResult.errors.length > 0) {
       throw new AppError(
         ErrorCode.MEMORY_PIPELINE_FAILED,
         'Memory pipeline failed: ' + pipelineResult.errors.join('; '),
         500,
       )
     }
     await prisma.novelProject.update({ where: { id }, data: { status: 'READY_FOR_NEXT_CHAPTER', currentStage: 'READY_FOR_NEXT_CHAPTER', lastAcceptedChapterNo: no } })
     return { success: true, data: { pipelineResult } }
   } catch (e) {
     await prisma.novelProject.update({ where: { id }, data: { status: 'CHAPTER_POST_PROCESSING_FAILED', currentStage: 'CHAPTER_POST_PROCESSING_FAILED' } })
     throw e
   }
 })

  server.get('/projects/:id/summaries', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const summaries = await chapterSummaryRepository.findByProject(id)
    return { success: true, data: summaries }
  })

  server.get('/projects/:id/summaries/:chapterNo', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const summary = await chapterSummaryRepository.findByProjectAndChapter(id, parseIntParam(chapterNo, 'chapterNo'))
    return { success: true, data: summary }
  })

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
}
