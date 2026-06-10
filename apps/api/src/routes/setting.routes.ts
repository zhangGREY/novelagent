import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { settingRepository } from '../repositories/SettingRepository'
import { projectIdParam } from '../utils/routeSchemas'

export async function settingRoutes(server: FastifyInstance) {
  server.post('/projects/:id/settings/generate', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    await orchestrator.generateSetting(id)
    const setting = await settingRepository.findByProjectId(id)
    return { success: true, data: setting }
  })

  server.get('/projects/:id/settings', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const setting = await settingRepository.findByProjectId(id)
    return { success: true, data: setting }
  })
}
