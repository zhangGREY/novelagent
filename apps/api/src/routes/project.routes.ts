import { FastifyInstance } from 'fastify'
import { projectService } from '../services/ProjectService'
import { CreateProjectInput, UpdateProjectInput } from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'
import { dashboardService } from '../services/DashboardService'

export async function projectRoutes(server: FastifyInstance) {
  server.post('/projects', async (request, reply) => {
    const body = request.body as CreateProjectInput
    if (!body.title?.trim() || !body.genre || !body.style || !body.lengthType) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'title, genre, style, lengthType are required')
    }
    const project = await projectService.createProject(body)
    reply.status(201).send({ success: true, data: project })
  })

  server.get('/projects', async () => {
    const projects = await projectService.listProjects()
    return { success: true, data: projects }
  })

  server.get('/projects/:id/dashboard', async (request) => {
    const { id } = request.params as { id: string }
    const dashboard = await dashboardService.getProjectDashboard(id)
    return { success: true, data: dashboard }
  })

  server.post('/projects/:id/recover-workflow-state', async (request) => {
    const { id } = request.params as { id: string }
    const result = await projectService.recoverWorkflowState(id)
    return { success: true, data: result }
  })

  server.get('/projects/:id', async (request) => {
    const { id } = request.params as { id: string }
    const project = await projectService.getProject(id)
    return { success: true, data: project }
  })

  server.patch('/projects/:id', async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as UpdateProjectInput
    const project = await projectService.updateProject(id, body)
    return { success: true, data: project }
  })
}
