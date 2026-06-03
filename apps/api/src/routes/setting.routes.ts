import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { settingRepository } from '../repositories/SettingRepository'

export async function settingRoutes(server: FastifyInstance) {
  server.post('/projects/:id/settings/generate', async (request) => {
    const { id } = request.params as { id: string }
    await orchestrator.generateSetting(id)
    const setting = await settingRepository.findByProjectId(id)
    return { success: true, data: setting }
  })

  server.get('/projects/:id/settings', async (request) => {
    const { id } = request.params as { id: string }
    const setting = await settingRepository.findByProjectId(id)
    return { success: true, data: setting }
  })
}
