import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { chapterRepository } from '../repositories/ChapterRepository'
import { reviewRepository } from '../repositories/ReviewRepository'
import { reactiveGenerationLoop } from '../services/scene/V30SceneServices'

export async function chapterRoutes(server: FastifyInstance) {
  server.post('/projects/:id/chapters/generate', async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as { chapterNo?: number; mode?: 'chapter' | 'scene' }
    const chapterNo = body.chapterNo || 1
    if (body.mode === 'scene') {
      const result = await reactiveGenerationLoop.generateChapterByScenes({ projectId: id, chapterNo, options: { forceReplan: true, autoCompose: true } })
      const chapter = await chapterRepository.findByProjectAndNo(id, chapterNo)
      return { success: true, data: { chapter, sceneResult: result } }
    }
    await orchestrator.generateChapter(id, chapterNo)
    const chapter = await chapterRepository.findByProjectAndNo(id, chapterNo)
    return { success: true, data: chapter }
  })

  server.get('/projects/:id/chapters', async (request) => {
    const { id } = request.params as { id: string }
    const chapters = await chapterRepository.findByProjectId(id)
    return { success: true, data: chapters }
  })

  server.get('/projects/:id/chapters/:chapterNo', async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const chapter = await chapterRepository.findByProjectAndNo(id, parseInt(chapterNo))
    return { success: true, data: chapter }
  })

  server.post('/projects/:id/chapters/:chapterNo/review', async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseInt(chapterNo)
    await orchestrator.reviewChapter(id, no)
    const chapter = await chapterRepository.findByProjectAndNo(id, no)
    const review = chapter ? await reviewRepository.findByChapterId(chapter.id) : null
    return { success: true, data: { reviewed: true, review } }
  })

  server.post('/projects/:id/chapters/:chapterNo/polish', async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseInt(chapterNo)
    await orchestrator.polishChapter(id, no)
    const chapter = await chapterRepository.findByProjectAndNo(id, no)
    return { success: true, data: chapter }
  })

  server.post('/projects/:id/chapters/:chapterNo/accept', async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseInt(chapterNo)
    const result = await orchestrator.acceptChapter(id, no)
    return { success: true, data: result }
  })
}
