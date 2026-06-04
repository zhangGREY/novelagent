import { FastifyInstance } from 'fastify'
import { temporalStateService } from '../services/TemporalStateService'

export async function temporalStateRoutes(server: FastifyInstance) {
  server.get('/projects/:id/temporal-state', async (request, reply) => {
    const { id } = request.params as { id: string }
    const state = await temporalStateService.getByProjectId(id)
    return { success: true, data: state }
  })

  server.post('/projects/:id/temporal-state/rebuild', async (request, reply) => {
    const { id } = request.params as { id: string }
    const state = await temporalStateService.rebuildFromHistory(id)
    return { success: true, data: state }
  })
}
