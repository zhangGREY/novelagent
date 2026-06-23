import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { characterGenerator } from '../services/CharacterGenerator'
import { characterRepository } from '../repositories/CharacterRepository'
import { projectIdParam, addCharacterBody, updateCharacterBody } from '../utils/routeSchemas'
import { AppError, ErrorCode } from '../utils/errors'

const characterIdParam = {
  type: 'object',
  properties: { id: { type: 'string' }, characterId: { type: 'string' } },
  required: ['id', 'characterId'],
}

function deserializeCharacter(character: any) {
  return {
    ...character,
    relationship: typeof character.relationship === 'string' ? JSON.parse(character.relationship) : character.relationship,
    arcMilestones: typeof character.arcMilestones === 'string' ? JSON.parse(character.arcMilestones) : character.arcMilestones,
    signatureLines: typeof character.signatureLines === 'string' ? JSON.parse(character.signatureLines) : character.signatureLines,
  }
}

export async function characterRoutes(server: FastifyInstance) {
  server.post('/projects/:id/characters/generate', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    await orchestrator.generateCharacters(id)
    const characters = await characterRepository.findByProjectId(id)
    return { success: true, data: characters.map(deserializeCharacter) }
  })

  server.get('/projects/:id/characters', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const characters = await characterRepository.findByProjectId(id)
    return { success: true, data: characters.map(deserializeCharacter) }
  })

  server.post('/projects/:id/characters/add', { schema: { params: projectIdParam, body: addCharacterBody } }, async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as { character?: any; aiGenerate?: boolean; requirement?: string }
    if (body.aiGenerate && body.requirement) {
      const characters = await characterGenerator.generateSingle(id, body.requirement)
      return { success: true, data: characters }
    }
    if (!body.character) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'character data or aiGenerate+requirement is required')
    }
    const character = await characterRepository.create({ projectId: id, ...body.character })
    return { success: true, data: character }
  })

  server.patch('/projects/:id/characters/:characterId', { schema: { params: characterIdParam, body: updateCharacterBody } }, async (request) => {
    const { id, characterId } = request.params as { id: string; characterId: string }
    const body = request.body as any
    const existing = await characterRepository.findById(characterId)
    if (!existing || existing.projectId !== id) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'Character not found')
    }
    const updated = await characterRepository.update(characterId, body)
    return { success: true, data: updated }
  })

  server.delete('/projects/:id/characters/:characterId', { schema: { params: characterIdParam } }, async (request) => {
    const { id, characterId } = request.params as { id: string; characterId: string }
    const existing = await characterRepository.findById(characterId)
    if (!existing || existing.projectId !== id) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'Character not found')
    }
    await characterRepository.deleteById(characterId)
    return { success: true }
  })
}
