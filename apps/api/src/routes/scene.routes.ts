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

function ids(request: any) {
  const params = request.params as { id: string; chapterNo: string; sceneNo?: string; loopRunId?: string }
  return {
    projectId: params.id,
    chapterNo: parseInt(params.chapterNo, 10),
    sceneNo: params.sceneNo ? parseInt(params.sceneNo, 10) : undefined,
    loopRunId: params.loopRunId,
  }
}

export async function sceneRoutes(server: FastifyInstance) {
  server.post('/projects/:id/chapters/:chapterNo/scenes/plan', async (request) => {
    const { projectId, chapterNo } = ids(request)
    const body = (request.body || {}) as { forceRegenerate?: boolean }
    return { success: true, data: await scenePlanner.planChapter({ projectId, chapterNo, forceRegenerate: body.forceRegenerate }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/plans', async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getPlans(projectId, chapterNo) }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/generate', async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    let plan = await sceneDebugService.getPlans(projectId, chapterNo).then(plans => plans.find(item => item.sceneNo === sceneNo))
    if (!plan) {
      const plans = await scenePlanner.planChapter({ projectId, chapterNo })
      plan = plans.find(item => item.sceneNo === sceneNo)
    }
    if (!plan) throw new Error('Scene plan not found')
    return { success: true, data: await sceneWriter.writeScene({ projectId, chapterNo, scenePlanId: plan.id }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/drafts', async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getDrafts(projectId, chapterNo) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/:sceneNo', async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    return { success: true, data: await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1) }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validate', async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    if (!scene.draft) throw new Error('Scene draft not found')
    return { success: true, data: await sceneValidator.validateScene({ projectId, chapterNo, sceneDraftId: scene.draft.id }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validations', async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    return { success: true, data: scene.validations }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repair', async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    if (!scene.draft || !scene.validations[0]) throw new Error('Scene draft or validation not found')
    return { success: true, data: await sceneRepairEngine.repairScene({ projectId, chapterNo, sceneDraftId: scene.draft.id, validationId: scene.validations[0].id }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repairs', async (request) => {
    const { projectId, chapterNo, sceneNo } = ids(request)
    const scene = await sceneDebugService.getScene(projectId, chapterNo, sceneNo || 1)
    return { success: true, data: scene.repairs }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/generate-loop', async (request) => {
    const { projectId, chapterNo } = ids(request)
    const body = (request.body || {}) as { forceReplan?: boolean; maxRepairRounds?: number; autoCompose?: boolean }
    return { success: true, data: await reactiveGenerationLoop.generateChapterByScenes({ projectId, chapterNo, options: body }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/loop-runs', async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getLoopRuns(projectId, chapterNo) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/loop-runs/:loopRunId', async (request) => {
    const { loopRunId } = ids(request)
    return { success: true, data: await sceneDebugService.getLoopRun(loopRunId || '') }
  })

  server.post('/projects/:id/chapters/:chapterNo/scenes/compose', async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await chapterComposer.composeChapter({ projectId, chapterNo }) }
  })

  server.get('/projects/:id/chapters/:chapterNo/scenes/composition', async (request) => {
    const { projectId, chapterNo } = ids(request)
    return { success: true, data: await sceneDebugService.getComposition(projectId, chapterNo) }
  })
}
