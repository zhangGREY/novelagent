import { FastifyInstance } from 'fastify'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectIdParam } from '../utils/routeSchemas'

export async function logRoutes(server: FastifyInstance) {
  server.get('/projects/:id/logs', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const logs = await aiLogRepository.findByProjectId(id)
    return { success: true, data: logs }
  })
}