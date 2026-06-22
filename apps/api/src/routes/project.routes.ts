import { FastifyInstance } from 'fastify'
import { projectService } from '../services/ProjectService'
import { projectRepository } from '../repositories/ProjectRepository'
import { orchestrator } from '../services/NovelOrchestrator'
import {
  CreateProjectInput,
  UpdateProjectInput,
  type ResetTargetStage,
  RESET_TARGET_STAGES,
} from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'
import { dashboardService } from '../services/DashboardService'
import { riskSuggestionService } from '../services/RiskSuggestionService'
import { projectIdParam, suggestionIdParam } from '../utils/routeSchemas'
import { parsePagination } from '../utils/pagination'

function exportFileName(title?: string | null) {
  const safeTitle = (title || 'novel')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80)
  return safeTitle + '_chapters.txt'
}

function chapterContent(chapter: any) {
  return chapter.finalContent || chapter.polishedContent || chapter.content || ''
}

function buildChaptersText(project: any) {
  const chapters = (project.chapters || [])
    .filter((chapter: any) => chapterContent(chapter).trim())
    .sort((a: any, b: any) => a.chapterNo - b.chapterNo)

  const header = [
    project.title || '未命名项目',
    '',
    '导出时间：' + new Date().toLocaleString('zh-CN', { hour12: false }),
    '章节数量：' + chapters.length,
    '',
    '============================================================',
    '',
  ].join('\n')

  if (chapters.length === 0) {
    return header + '暂无可导出的章节正文。\n'
  }

  return header + chapters.map((chapter: any) => {
    const title = chapter.title ? ' · ' + chapter.title : ''
    return [
      '第 ' + chapter.chapterNo + ' 章' + title,
      '',
      chapterContent(chapter).trim(),
      '',
      '------------------------------------------------------------',
      '',
    ].join('\n')
  }).join('\n')
}

export async function projectRoutes(server: FastifyInstance) {
  server.post('/projects', async (request, reply) => {
    const body = request.body as CreateProjectInput
    if (!body.title?.trim() || !body.genre || !body.style || !body.lengthType) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'title, genre, style, lengthType are required')
    }
    const project = await projectService.createProject(body)
    reply.status(201).send({ success: true, data: project })
  })

  server.get('/projects', async (request) => {
    const { page, limit } = parsePagination(request.query as Record<string, string | undefined>)
    const [projects, total] = await Promise.all([
      projectRepository.findMany({ skip: (page - 1) * limit, take: limit }),
      projectRepository.count(),
    ])
    return {
      success: true,
      data: projects,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    }
  })

  server.get('/projects/:id/dashboard', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const dashboard = await dashboardService.getProjectDashboard(id)
    return { success: true, data: dashboard }
  })

  server.get('/projects/:id/risk-suggestions', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const suggestions = await riskSuggestionService.list(id)
    return { success: true, data: suggestions }
  })

  server.post('/projects/:id/risk-suggestions/:suggestionId/apply', { schema: { params: suggestionIdParam } }, async (request) => {
    const { id, suggestionId } = request.params as { id: string; suggestionId: string }
    const result = await riskSuggestionService.apply(id, suggestionId)
    return { success: true, data: result }
  })

  server.post('/projects/:id/recover-workflow-state', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const result = await projectService.recoverWorkflowState(id)
    return { success: true, data: result }
  })

  server.get('/projects/:id/export/chapters', { schema: { params: projectIdParam } }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const project = await projectService.getProject(id)
    const fileName = exportFileName(project.title)
    const content = buildChaptersText(project)
    reply
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(fileName))
      .send(Buffer.from('\ufeff' + content, 'utf8'))
  })

  server.get('/projects/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const project = await projectService.getProject(id)
    return { success: true, data: project }
  })

  server.patch('/projects/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as UpdateProjectInput
    const project = await projectService.updateProject(id, body)
    return { success: true, data: project }
  })

  server.post('/projects/:id/reset-to-stage', {
    schema: {
      params: projectIdParam,
      body: {
        type: 'object',
        required: ['targetStage'],
        additionalProperties: false,
        properties: {
          targetStage: { type: 'string', enum: [...RESET_TARGET_STAGES] },
        },
      },
    },
  }, async (request) => {
    const { id } = request.params as { id: string }
    const { targetStage } = request.body as { targetStage: ResetTargetStage }
    const project = await orchestrator.resetToStage(id, targetStage)
    return { success: true, data: project }
  })
}
