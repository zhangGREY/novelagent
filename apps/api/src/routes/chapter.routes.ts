import { FastifyInstance } from 'fastify'
import { chapterGenerator } from '../services/ChapterGenerator'
import { reviewGenerator } from '../services/ReviewGenerator'
import { polishGenerator } from '../services/PolishGenerator'
import { chapterRepository } from '../repositories/ChapterRepository'
import { projectRepository } from '../repositories/ProjectRepository'

export async function chapterRoutes(server: FastifyInstance) {
  server.post('/projects/:id/chapters/generate', async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as { chapterNo?: number }
    const chapterNo = body.chapterNo || 1
    await chapterGenerator.generate(id, chapterNo)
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
    await reviewGenerator.generate(id, parseInt(chapterNo))
    return { success: true, data: { reviewed: true } }
  })

  server.post('/projects/:id/chapters/:chapterNo/polish', async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    await polishGenerator.generate(id, parseInt(chapterNo))
    const chapter = await chapterRepository.findByProjectAndNo(id, parseInt(chapterNo))
    return { success: true, data: chapter }
  })

  server.post('/projects/:id/chapters/:chapterNo/accept', async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const no = parseInt(chapterNo)
    const chapter = await chapterRepository.findByProjectAndNo(id, no)
    if (chapter?.polishedContent) {
      await chapterRepository.update(id, no, { finalContent: chapter.polishedContent, status: 'FINAL' })
    }
    await projectRepository.updateStatus(id, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
    return { success: true }
  })
}