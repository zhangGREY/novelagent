import { FastifyInstance } from 'fastify'
import { QualityDecisionAction } from '@novel-agent/shared'
import { prisma } from '../lib/prisma'
import { qualityDecisionService } from '../services/quality/QualityDecisionService'
import { qualityRunService } from '../services/quality/QualityRunService'
import { qualityWorkerService } from '../services/quality/QualityWorkerService'
import { AppError, ErrorCode } from '../utils/errors'
import { parseIntParam, qualityRunBody, qualityDecisionBody } from '../utils/routeSchemas'

function parseJson(value: string | null | undefined) {
  if (!value) return undefined
  try { return JSON.parse(value) } catch { return undefined }
}

function toRunDto(run: any) {
  if (!run) return null
  return {
    ...run,
    inputSnapshot: parseJson(run.inputSnapshot),
    gateResult: parseJson(run.gateResult),
    steps: (run.steps || []).map((step: any) => ({
      ...step,
      input: parseJson(step.inputJson),
      output: parseJson(step.outputJson),
    })),
    issues: run.issues || [],
    decisions: run.decisions || [],
  }
}

async function getOwnedRun(projectId: string, runId: string) {
  const run = await qualityRunService.get(runId)
  if (!run || run.projectId !== projectId) {
    throw new AppError(ErrorCode.VALIDATION_ERROR, 'Quality run not found', 404)
  }
  return run
}

export async function qualityRoutes(server: FastifyInstance) {
  server.post('/projects/:id/chapters/:chapterNo/quality-runs', {
    schema: { body: qualityRunBody },
  }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    const body = (request.body || {}) as { mode?: 'chapter' | 'scene' }
    const run = await qualityRunService.createOrGetActive({
      projectId: id,
      chapterNo: parseIntParam(chapterNo, 'chapterNo'),
      mode: body.mode || 'chapter',
    })
    qualityWorkerService.kick()
    return { success: true, data: toRunDto(run) }
  })

  server.get('/projects/:id/quality-runs/:runId', async (request) => {
    const { id, runId } = request.params as { id: string; runId: string }
    return { success: true, data: toRunDto(await getOwnedRun(id, runId)) }
  })

  server.get('/projects/:id/quality-runs', async (request) => {
    const { id } = request.params as { id: string }
    const runs = await prisma.qualityRun.findMany({
      where: { projectId: id },
      include: {
        steps: { orderBy: [{ createdAt: 'asc' }] },
        issues: { orderBy: [{ createdAt: 'asc' }] },
        decisions: { orderBy: [{ createdAt: 'asc' }] },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    })
    return { success: true, data: runs.map(toRunDto) }
  })

  server.get('/quality-runs/active', async () => {
    const runs = await prisma.qualityRun.findMany({
      where: { activeKey: { not: null } },
      include: {
        project: { select: { title: true } },
        steps: { orderBy: [{ createdAt: 'asc' }] },
        issues: true,
        decisions: true,
      },
      orderBy: { updatedAt: 'desc' },
    })
    return { success: true, data: runs.map(toRunDto) }
  })

  server.post('/projects/:id/quality-runs/:runId/retry', async (request) => {
    const { id, runId } = request.params as { id: string; runId: string }
    await getOwnedRun(id, runId)
    await qualityRunService.retry(runId)
    qualityWorkerService.kick()
    return { success: true, data: toRunDto(await getOwnedRun(id, runId)) }
  })

  server.post('/projects/:id/quality-runs/:runId/cancel', async (request) => {
    const { id, runId } = request.params as { id: string; runId: string }
    await getOwnedRun(id, runId)
    await qualityRunService.requestCancel(runId)
    return { success: true, data: toRunDto(await getOwnedRun(id, runId)) }
  })

  server.post('/projects/:id/quality-runs/:runId/decision', {
    schema: { body: qualityDecisionBody },
  }, async (request) => {
    const { id, runId } = request.params as { id: string; runId: string }
    await getOwnedRun(id, runId)
    const body = request.body as {
      action: QualityDecisionAction
      overrideReason?: string
    }
    if (!Object.values(QualityDecisionAction).includes(body.action)) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'Invalid quality decision action', 400)
    }
    await qualityDecisionService.decide(runId, body)
    if (body.action === QualityDecisionAction.REQUEST_REVISION) {
      qualityWorkerService.kick()
    }
    return { success: true, data: toRunDto(await getOwnedRun(id, runId)) }
  })

  server.get('/projects/:id/canon-facts', async (request) => {
    const { id } = request.params as { id: string }
    const facts = await prisma.storyCanonFact.findMany({
      where: { projectId: id },
      orderBy: [
        { status: 'asc' },
        { validFromChapter: 'desc' },
        { createdAt: 'desc' },
      ],
    })
    return { success: true, data: facts }
  })
}
