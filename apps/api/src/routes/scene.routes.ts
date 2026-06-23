import { FastifyInstance } from 'fastify'
import {
  chapterComposer,
  reactiveGenerationLoop,
  sceneDebugService,
  scenePlanner,
  sceneRepairEngine,
  sceneValidator,
  sceneWriter,
} from '../services/scene/V30SceneServices'
import { chapterNoParam, sceneNoParam, parseIntParam, planSceneBody, generateLoopBody } from '../utils/routeSchemas'

function ids(request: any) {
  const params = request.params as { id: string; chapterNo: string; sceneNo?: string; loopRunId?: string }
  return {
    projectId: params.id,
    chapterNo: parseIntParam(params.chapterNo, 'chapterNo'),
    sceneNo: params.sceneNo ? parseIntParam(params.sceneNo, 'sceneNo') : undefined,
    loopRunId: params.loopRunId,
  }
}

export async function sceneRoutes(server: FastifyInstance) {
  server.post('/projects/:id/chapters/:chapterNo/scenes/plan', { schema: { params: chapterNoParam, body: planSceneBody } }, async (request) => {
    const { projectId, chapterNo } = ids(request)
    const body = (request.body || {}) as { forceRegenerate?: boolean }
    return { success: true, data: await scenePlanner.planChapter({ projectId, chapterNo, forceRegenerate: body.forceRegenerate }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/plans', { schema: { params: chapterNoParam } }, async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getPlans(projectId, chapterNo) }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/generate', { schema: { params: sceneNoParam } }, async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    let plan = await sceneDebugService.getPlans(projectId, chapterNo).then(plans => plans.find(item => item.sceneNo === sceneNo))
    if (!plan) {
      const plans = await scenePlanner.planChapter({ projectId, chapterNo })
      plan = plans.find(item => item.sceneNo === sceneNo)
    }
    if (!plan) throw new Error('Scene plan not found')
    return { success: true, data: await sceneWriter.writeScene({ projectId, chapterNo, scenePlanId: plan.id }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/drafts', { schema: { params: chapterNoParam } }, async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getDrafts(projectId, chapterNo) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/:sceneNo', { schema: { params: sceneNoParam } }, async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    return { success: true, data: await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1) }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validate', { schema: { params: sceneNoParam } }, async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    if (!scene.draft) throw new Error('Scene draft not found')
    return { success: true, data: await sceneValidator.validateScene({ projectId, chapterNo, sceneDraftId: scene.draft.id }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validations', { schema: { params: sceneNoParam } }, async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    return { success: true, data: scene.validations }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repair', { schema: { params: sceneNoParam } }, async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    if (!scene.draft || !scene.validations[0]) throw new Error('Scene draft or validation not found')
    return { success: true, data: await sceneRepairEngine.repairScene({ projectId, chapterNo, sceneDraftId: scene.draft.id, validationId: scene.validations[0].id }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repairs', { schema: { params: sceneNoParam } }, async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    return { success: true, data: scene.repairs }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/generate-loop', { schema: { params: chapterNoParam, body: generateLoopBody } }, async (request) => {
    const { projectId, chapterNo } = ids(request)
    const body = (request.body || {}) as { forceReplan?: boolean; maxRepairRounds?: number; autoCompose?: boolean }
    return { success: true, data: await reactiveGenerationLoop.generateChapterByScenes({ projectId, chapterNo, options: body }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/loop-runs', { schema: { params: chapterNoParam } }, async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getLoopRuns(projectId, chapterNo) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/loop-runs/:loopRunId', { schema: { params: chapterNoParam } }, async (request) => {
    const { loopRunId } = ids(request)
    return { success: true, data: await sceneDebugService.getLoopRun(loopRunId || '') }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/compose', { schema: { params: chapterNoParam } }, async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await chapterComposer.composeChapter({ projectId, chapterNo }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/composition', { schema: { params: chapterNoParam } }, async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getComposition(projectId, chapterNo) }
  })
}
