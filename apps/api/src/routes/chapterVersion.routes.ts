import { FastifyInstance } from 'fastify'
import { chapterVersionService } from '../services/ChapterVersionService'
import { chapterNoParam, versionIdParam, parseIntParam } from '../utils/routeSchemas'

export async function chapterVersionRoutes(server: FastifyInstance) {
  server.get('/projects/:id/chapters/:chapterNo/versions', { schema: { params: chapterNoParam } }, async (request, reply) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const versions = await chapterVersionService.listVersions(id, parseIntParam(chapterNo, 'chapterNo'))
    return { success: true, data: versions }
  })

  server.post('/projects/:id/chapters/:chapterNo/versions/:versionId/restore', { schema: { params: versionIdParam } }, async (request, reply) => {
    const { id, chapterNo, versionId } = request.params as { id: string; chapterNo: string; versionId: string }
    const chapter = await chapterVersionService.restoreVersion(id, parseIntParam(chapterNo, 'chapterNo'), versionId)
    return { success: true, data: chapter }
  })
}
