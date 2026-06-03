import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { outlineRepository } from '../repositories/OutlineRepository'

export async function outlineRoutes(server: FastifyInstance) {
  server.post('/projects/:id/outlines/generate', async (request) => {
    const { id } = request.params as { id: string }
    await orchestrator.generateOutline(id)
    const outlines = await outlineRepository.findByProjectId(id)
    return { success: true, data: outlines }
  })

  server.get('/projects/:id/outlines', async (request) => {
    const { id } = request.params as { id: string }
    const outlines = await outlineRepository.findByProjectId(id)
    return { success: true, data: outlines }
  })

  server.patch('/projects/:id/outlines/:outlineId', async (request) => {
    const { outlineId } = request.params as { outlineId: string }
    const body = request.body as any
    const outline = await outlineRepository.update(outlineId, body)
    return { success: true, data: outline }
  })
}
