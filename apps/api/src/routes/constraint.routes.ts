import { FastifyInstance } from 'fastify'
import { constraintRepository } from '../repositories/ConstraintRepository'
import { projectIdParam, constraintIdParam, createConstraintBody, updateConstraintBody } from '../utils/routeSchemas'

export async function constraintRoutes(server: FastifyInstance) {
  server.post('/projects/:id/constraints', { schema: { params: projectIdParam, body: createConstraintBody } }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const body = request.body as { constraintType: string; content: string; source?: string }
    const constraint = await constraintRepository.create(id, body)
    reply.status(201).send({ success: true, data: constraint })
  })

  server.get('/projects/:id/constraints', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const constraints = await constraintRepository.findByProjectId(id)
    return { success: true, data: constraints }
  })

  server.patch('/projects/:id/constraints/:constraintId', { schema: { params: constraintIdParam, body: updateConstraintBody } }, async (request) => {
    const { constraintId } = request.params as { constraintId: string }
    const body = request.body as { content?: string; isActive?: boolean }
    const constraint = await constraintRepository.update(constraintId, body)
    return { success: true, data: constraint }
  })

  server.delete('/projects/:id/constraints/:constraintId', { schema: { params: constraintIdParam } }, async (request) => {
    const { constraintId } = request.params as { constraintId: string }
    await constraintRepository.delete(constraintId)
    return { success: true }
  })
}