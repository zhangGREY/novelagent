import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { conceptRepository } from '../repositories/ConceptRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { AppError, ErrorCode } from '../utils/errors'
import { projectIdParam, conceptIdParam } from '../utils/routeSchemas'

function deserializeConcept(concept: any) {
  return {
    ...concept,
    riskFlags: typeof concept.riskFlags === 'string' ? JSON.parse(concept.riskFlags) : concept.riskFlags,
  }
}

export async function conceptRoutes(server: FastifyInstance) {
  server.post('/projects/:id/concepts/generate', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    await orchestrator.generateConcepts(id)
    const concepts = await conceptRepository.findByProjectId(id)
    return { success: true, data: concepts.map(deserializeConcept) }
  })

  server.get('/projects/:id/concepts', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const concepts = await conceptRepository.findByProjectId(id)
    return { success: true, data: concepts.map(deserializeConcept) }
  })

  server.post('/projects/:id/concepts/:conceptId/select', { schema: { params: conceptIdParam } }, async (request) => {
    const { id, conceptId } = request.params as { id: string; conceptId: string }
    const concept = await conceptRepository.findById(conceptId)
    if (!concept || concept.projectId !== id) throw new AppError(ErrorCode.CONCEPT_NOT_FOUND, 'Concept not found', 404)
    const project = await orchestrator.selectConcept(id, conceptId)
    return { success: true, data: project }
  })
}
