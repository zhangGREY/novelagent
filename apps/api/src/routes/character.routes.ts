import { FastifyInstance } from 'fastify'
import { characterGenerator } from '../services/CharacterGenerator'
import { characterRepository } from '../repositories/CharacterRepository'

export async function characterRoutes(server: FastifyInstance) {
  server.post('/projects/:id/characters/generate', async (request) => {
    const { id } = request.params as { id: string }
    await characterGenerator.generate(id)
    const characters = await characterRepository.findByProjectId(id)
    return { success: true, data: characters }
  })

  server.get('/projects/:id/characters', async (request) => {
    const { id } = request.params as { id: string }
    const characters = await characterRepository.findByProjectId(id)
    return { success: true, data: characters }
  })
}