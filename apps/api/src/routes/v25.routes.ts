import { FastifyInstance } from 'fastify'
import {
  creativeAnalysisService,
  experienceEvaluationService,
  experienceRuleService,
  genreRuleService,
  knowledgeBaseService,
  styleCorpusService,
  tensionCurveService,
  v25SeedDataService,
  writingTemplateService,
} from '../services/V25KnowledgeServices'
import { projectIdParam, chapterNoParam, parseIntParam } from '../utils/routeSchemas'

function query(request: any) {
  return request.query || {}
}

export async function v25Routes(server: FastifyInstance) {
  server.post('/v25/seed', async () => ({ success: true, data: await v25SeedDataService.seedDefaults() }))

  server.get('/knowledge', async (request) => ({ success: true, data: await knowledgeBaseService.list(query(request)) }))
  server.post('/knowledge', async (request) => ({ success: true, data: await knowledgeBaseService.create(request.body || {}) }))
  server.get('/knowledge/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await knowledgeBaseService.getById(id) }
  })
  server.patch('/knowledge/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await knowledgeBaseService.update(id, request.body || {}) }
  })
  server.delete('/knowledge/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await knowledgeBaseService.deactivate(id) }
  })

  server.get('/genre-rules', async (request) => ({ success: true, data: await genreRuleService.list(query(request)) }))
  server.post('/genre-rules', async (request) => ({ success: true, data: await genreRuleService.create(request.body || {}) }))
  server.patch('/genre-rules/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await genreRuleService.update(id, request.body || {}) }
  })
  server.delete('/genre-rules/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await genreRuleService.update(id, { isActive: false }) }
  })
  server.post('/genre-rules/seed', async () => ({ success: true, data: await genreRuleService.seedDefaultRules() }))

  server.get('/writing-templates', async (request) => ({ success: true, data: await writingTemplateService.list(query(request)) }))
  server.post('/writing-templates', async (request) => ({ success: true, data: await writingTemplateService.create(request.body || {}) }))
  server.patch('/writing-templates/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await writingTemplateService.update(id, request.body || {}) }
  })
  server.delete('/writing-templates/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await writingTemplateService.update(id, { isActive: false }) }
  })
  server.post('/writing-templates/seed', async () => ({ success: true, data: await writingTemplateService.seedDefaultTemplates() }))

  server.get('/style-corpus', async (request) => ({ success: true, data: await styleCorpusService.list(query(request)) }))
  server.post('/style-corpus', async (request) => ({ success: true, data: await styleCorpusService.create(request.body || {}) }))
  server.patch('/style-corpus/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await styleCorpusService.update(id, request.body || {}) }
  })
  server.delete('/style-corpus/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await styleCorpusService.update(id, { isActive: false }) }
  })

  server.get('/experience-rules', async (request) => ({ success: true, data: await experienceRuleService.list(query(request)) }))
  server.post('/experience-rules', async (request) => ({ success: true, data: await experienceRuleService.create(request.body || {}) }))
  server.patch('/experience-rules/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await experienceRuleService.update(id, request.body || {}) }
  })
  server.delete('/experience-rules/:id', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await experienceRuleService.update(id, { isActive: false }) }
  })
  server.post('/experience-rules/seed', async () => ({ success: true, data: await experienceRuleService.seedDefaultRules() }))

  server.post('/projects/:id/chapters/:chapterNo/experience-evaluate', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    return { success: true, data: await experienceEvaluationService.evaluateChapter({ projectId: id, chapterNo: parseIntParam(chapterNo, 'chapterNo') }) }
  })
  server.get('/projects/:id/chapters/:chapterNo/experience-evaluation', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    return { success: true, data: await experienceEvaluationService.getByChapter(id, parseIntParam(chapterNo, 'chapterNo')) }
  })
  server.get('/projects/:id/experience-evaluations', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await experienceEvaluationService.listByProject(id) }
  })

  server.get('/projects/:id/tension-curve', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await tensionCurveService.listByProject(id) }
  })
  server.post('/projects/:id/chapters/:chapterNo/tension-curve', { schema: { params: chapterNoParam } }, async (request) => {
    const { id, chapterNo } = request.params as { id: string; chapterNo: string }
    return { success: true, data: await tensionCurveService.createOrUpdatePoint({ projectId: id, chapterNo: parseIntParam(chapterNo, 'chapterNo') }) }
  })
  server.get('/projects/:id/tension-analysis', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const q = query(request)
    return { success: true, data: await tensionCurveService.analyzeRecentTension({ projectId: id, chapterNo: q.chapterNo ? parseInt(q.chapterNo, 10) : undefined }) }
  })

  server.get('/projects/:id/creative-analysis', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await creativeAnalysisService.getLatest(id) }
  })
  server.post('/projects/:id/creative-analysis/generate', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    return { success: true, data: await creativeAnalysisService.generate(id) }
  })
}
