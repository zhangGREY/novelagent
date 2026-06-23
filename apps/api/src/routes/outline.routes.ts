import { FastifyInstance } from 'fastify'
import { orchestrator } from '../services/NovelOrchestrator'
import { outlineRepository } from '../repositories/OutlineRepository'
import { outlineGenerator } from '../services/OutlineGenerator'
import { projectIdParam, outlineIdParam, extendOutlineBody } from '../utils/routeSchemas'
import { parsePagination } from '../utils/pagination'

export async function outlineRoutes(server: FastifyInstance) {
  server.post('/projects/:id/outlines/generate', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    await orchestrator.generateOutline(id)
    const outlines = await outlineRepository.findByProjectId(id)
    return { success: true, data: outlines }
  })

  server.get('/projects/:id/outlines', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const { page, limit } = parsePagination(request.query as Record<string, string | undefined>)
    const [outlines, total] = await Promise.all([
      outlineRepository.findByProjectId(id, { skip: (page - 1) * limit, take: limit }),
      outlineRepository.countByProjectId(id),
    ])
    return {
      success: true,
      data: outlines,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    }
  })

  server.post('/projects/:id/outlines/extend', { schema: { params: projectIdParam, body: extendOutlineBody } }, async (request) => {
    const { id } = request.params as { id: string }
    const body = (request.body || {}) as { startChapterNo?: number; count?: number }
    const outlines = await outlineGenerator.extend(id, body)
    return { success: true, data: outlines }
  })

  server.patch('/projects/:id/outlines/:outlineId', { schema: { params: outlineIdParam } }, async (request) => {
    const { outlineId } = request.params as { outlineId: string }
    const body = request.body as any
    const outline = await outlineRepository.update(outlineId, body)
    return { success: true, data: outline }
  })
}
