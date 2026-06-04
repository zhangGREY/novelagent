import { FastifyInstance } from 'fastify'
import { snapshotService } from '../services/SnapshotService'

export async function snapshotRoutes(server: FastifyInstance) {
  server.get('/projects/:id/snapshots', async (request, reply) => {
    const { id } = request.params as { id: string }
    const snapshots = await snapshotService.listByProject(id)
    return { success: true, data: snapshots }
  })

  server.post('/projects/:id/snapshots', async (request, reply) => {
    const { id } = request.params as { id: string }
    const body = request.body as any
    const snapshot = await snapshotService.createSnapshot({
      projectId: id,
      chapterNo: body.chapterNo,
      snapshotType: body.snapshotType || 'MANUAL',
      title: body.title,
      createdBy: 'user',
    })
    return { success: true, data: snapshot }
  })

  server.get('/projects/:id/snapshots/:snapshotId', async (request, reply) => {
    const { snapshotId } = request.params as { snapshotId: string }
    const snapshot = await snapshotService.getById(snapshotId)
    if (!snapshot) return { success: false, error: { code: 'SNAPSHOT_NOT_FOUND', message: 'Snapshot not found' } }
    return { success: true, data: snapshot }
  })
}
