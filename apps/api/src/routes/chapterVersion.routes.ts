import { FastifyInstance } from 'fastify'
import { chapterVersionService } from '../services/ChapterVersionService'

export async function chapterVersionRoutes(server: FastifyInstance) {
  server.get('/projects/:id/chapters/:chapterNo/versions', async (request, reply) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const versions = await chapterVersionService.listVersions(id, parseInt(chapterNo))
    return { success: true, data: versions }
  })

  server.post('/projects/:id/chapters/:chapterNo/versions/:versionId/restore', async (request, reply) => {
    const { id, chapterNo, versionId } = request.params as { id: string; chapterNo: string; versionId: string }
    const chapter = await chapterVersionService.restoreVersion(id, parseInt(chapterNo), versionId)
    return { success: true, data: chapter }
  })
}
