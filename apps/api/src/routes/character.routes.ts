import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { characterRepository } from '../repositories/CharacterRepository'
import { projectIdParam } from '../utils/routeSchemas'

export async function characterRoutes(server: FastifyInstance) {
  server.post('/projects/:id/characters/generate', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    await orchestrator.generateCharacters(id)
    const characters = await characterRepository.findByProjectId(id)
    return { success: true, data: characters }
  })

  server.get('/projects/:id/characters', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const characters = await characterRepository.findByProjectId(id)
    return { success: true, data: characters }
  })
}
