import { FastifyInstance } from 'fastify'
import { liveStateCacheService } from '../services/LiveStateCacheService'
import { projectIdParam } from '../utils/routeSchemas'

export async function liveStateCacheRoutes(server: FastifyInstance) {
  server.get('/projects/:id/live-state-cache', { schema: { params: projectIdParam } }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const cache = await liveStateCacheService.get(id)
    return { success: true, data: cache }
  })

  server.post('/projects/:id/live-state-cache/refresh', { schema: { params: projectIdParam } }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const cache = await liveStateCacheService.refresh(id)
    return { success: true, data: cache }
  })
}
