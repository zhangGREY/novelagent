import { FastifyInstance } from 'fastify'
import { conceptGenerator } from '../services/ConceptGenerator'
import { conceptRepository } from '../repositories/ConceptRepository'
import { projectRepository } from '../repositories/ProjectRepository'
import { AppError, ErrorCode } from '../utils/errors'

export async function conceptRoutes(server: FastifyInstance) {
  server.post('/projects/:id/concepts/generate', async (request) => {
    const { id } = request.params as { id: string }
    const project = await projectRepository.findById(id)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    const concepts = await conceptGenerator.generate(id)
    return { success: true, data: concepts }
  })

  server.get('/projects/:id/concepts', async (request) => {
    const { id } = request.params as { id: string }
    const concepts = await conceptRepository.findByProjectId(id)
    return { success: true, data: concepts }
  })

  server.post('/projects/:id/concepts/:conceptId/select', async (request) => {
    const { id, conceptId } = request.params as { id: string; conceptId: string }
    const concept = await conceptRepository.findById(conceptId)
    if (!concept || concept.projectId !== id) throw new AppError(ErrorCode.CONCEPT_NOT_FOUND, 'Concept not found', 404)
    const project = await projectRepository.update(id, { selectedConceptId: conceptId, status: 'CONCEPT_SELECTED', currentStage: 'CONCEPT_SELECTED' })
    return { success: true, data: project }
  })
}