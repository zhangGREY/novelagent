import { FastifyInstance } from 'fastify'
import { settingGenerator } from '../services/SettingGenerator'
import { settingRepository } from '../repositories/SettingRepository'

export async function settingRoutes(server: FastifyInstance) {
  server.post('/projects/:id/settings/generate', async (request) => {
    const { id } = request.params as { id: string }
    await settingGenerator.generate(id)
    const setting = await settingRepository.findByProjectId(id)
    return { success: true, data: setting }
  })

  server.get('/projects/:id/settings', async (request) => {
    const { id } = request.params as { id: string }
    const setting = await settingRepository.findByProjectId(id)
    return { success: true, data: setting }
  })
}