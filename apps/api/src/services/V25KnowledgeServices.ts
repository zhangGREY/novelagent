import { prisma } from '../lib/prisma'
import { llmClient } from './LLMClient'
import { promptService } from './PromptService'
import { parseAndFixJson } from '../utils/jsonParser'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { defaultExperienceRules, defaultGenreRules, defaultKnowledgeEntries, defaultStyleCorpus, defaultWritingTemplates } from './v25SeedData'

function json(value: any) {
  return value === undefined || value === null ? undefined : JSON.stringify(value)
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback
  try { return JSON.parse(value) as T } catch { return fallback }
}

const EXPERIENCE_SCORE_FIELDS = [
  'overallScore',
  'coolPointScore',
  'conflictScore',
  'rhythmScore',
  'hookScore',
  'characterScore',
  'commercialScore',
]

function normalizeExperienceScore(value: any) {
  if (value === undefined || value === null) return value
  const num = Number(value)
  if (!Number.isFinite(num)) return value
  const normalized = num > 0 && num <= 10 ? num * 10 : num
  return Math.max(0, Math.min(100, Math.round(normalized)))
}

function normalizeExperienceEvaluation<T extends Record<string, any> | null>(row: T): T {
  if (!row) return row
  const normalized: Record<string, any> = { ...row }
  for (const field of EXPERIENCE_SCORE_FIELDS) {
    normalized[field] = normalizeExperienceScore(normalized[field])
  }
  return normalized as T
}

function containsAny(text: string, tags: string[]) {
  const lower = text.toLowerCase()
  return tags.some(tag => lower.includes(tag.toLowerCase()))
}

export class V25SeedDataService {
  async seedDefaults() {
    for (const item of defaultKnowledgeEntries) {
      await prisma.knowledgeEntry.upsert({
        where: { id: 'seed-knowledge-' + item.title },
        update: { ...item, tags: json(item.tags), isActive: true },
        create: { id: 'seed-knowledge-' + item.title, ...item, tags: json(item.tags) },
      })
    }
    for (const item of defaultGenreRules) {
      await prisma.genreRule.upsert({
        where: { id: 'seed-genre-' + item.genre + '-' + item.title },
        update: { ...item, isActive: true },
        create: { id: 'seed-genre-' + item.genre + '-' + item.title, ...item },
      })
    }
    for (const item of defaultWritingTemplates) {
      await prisma.writingTemplate.upsert({
        where: { id: 'seed-template-' + item.name },
        update: { ...item, structure: json(item.structure)!, triggerTags: json(item.triggerTags), isActive: true },
        create: { id: 'seed-template-' + item.name, ...item, structure: json(item.structure)!, triggerTags: json(item.triggerTags) },
      })
    }
    for (const item of defaultExperienceRules) {
      await prisma.experienceRule.upsert({
        where: { id: 'seed-experience-' + item.ruleName },
        update: { ...item, isActive: true },
        create: { id: 'seed-experience-' + item.ruleName, ...item },
      })
    }
    for (const item of defaultStyleCorpus) {
      await prisma.styleCorpus.upsert({
        where: { id: 'seed-style-' + item.styleName + '-' + item.contentType },
        update: { ...item, tags: json(item.tags), isActive: true },
        create: { id: 'seed-style-' + item.styleName + '-' + item.contentType, ...item, tags: json(item.tags) },
      })
    }
    return this.countDefaults()
  }

  async countDefaults() {
    const [knowledge, genreRules, templates, experienceRules, styleCorpus] = await Promise.all([
      prisma.knowledgeEntry.count(),
      prisma.genreRule.count(),
      prisma.writingTemplate.count(),
      prisma.experienceRule.count(),
      prisma.styleCorpus.count(),
    ])
    return { knowledge, genreRules, templates, experienceRules, styleCorpus }
  }
}

export class KnowledgeBaseService {
  list(query: any = {}) {
    return prisma.knowledgeEntry.findMany({
      where: {
        isActive: query.includeInactive ? undefined : true,
        projectId: query.projectId,
        scope: query.scope,
        category: query.category,
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  create(input: any) {
    return prisma.knowledgeEntry.create({ data: { ...input, tags: json(input.tags) } })
  }

  update(id: string, input: any) {
    return prisma.knowledgeEntry.update({ where: { id }, data: { ...input, tags: input.tags !== undefined ? json(input.tags) : undefined } })
  }

  getById(id: string) {
    return prisma.knowledgeEntry.findUnique({ where: { id } })
  }

  deactivate(id: string) {
    return prisma.knowledgeEntry.update({ where: { id }, data: { isActive: false } })
  }

  async getForGeneration(input: { projectId: string; genre: string; category?: string; tags?: string[]; limit?: number }) {
    const rows = await prisma.knowledgeEntry.findMany({
      where: {
        isActive: true,
        category: input.category,
        OR: [{ scope: 'system' }, { scope: 'genre' }, { scope: 'project', projectId: input.projectId }],
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take: Math.max(input.limit || 8, 20),
    })
    if (!input.tags?.length) return rows.slice(0, input.limit || 8)
    return rows.filter(row => containsAny((row.title + row.content + (row.tags || '')), input.tags || [])).slice(0, input.limit || 8)
  }
}

export class GenreRuleService {
  async list(query: any = {}) {
    return prisma.genreRule.findMany({
      where: { isActive: query.includeInactive ? undefined : true, genre: query.genre, ruleType: query.ruleType },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  create(input: any) { return prisma.genreRule.create({ data: { ...input, examples: json(input.examples) } }) }
  update(id: string, input: any) { return prisma.genreRule.update({ where: { id }, data: { ...input, examples: input.examples !== undefined ? json(input.examples) : undefined } }) }
  seedDefaultRules() { return v25SeedDataService.seedDefaults() }

  async getRulesForStage(input: { genre: string; stage: 'outline' | 'chapter' | 'review' | 'polish' }) {
    const stageTypes: Record<string, string[]> = {
      outline: ['OPENING', 'PLOT', 'CHARACTER', 'POWER_SYSTEM'],
      chapter: ['RHYTHM', 'CONFLICT', 'COOL_POINT', 'HOOK', 'POWER_SYSTEM'],
      review: ['RHYTHM', 'CONFLICT', 'COOL_POINT', 'HOOK', 'CHARACTER'],
      polish: ['COOL_POINT', 'HOOK', 'RHYTHM'],
    }
    return prisma.genreRule.findMany({
      where: {
        isActive: true,
        ruleType: { in: stageTypes[input.stage] || [] },
        OR: [{ genre: input.genre }, { genre: '通用' }],
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take: 10,
    })
  }
}

export class WritingTemplateService {
  list(query: any = {}) {
    return prisma.writingTemplate.findMany({
      where: { isActive: query.includeInactive ? undefined : true, genre: query.genre, templateType: query.templateType },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  create(input: any) {
    return prisma.writingTemplate.create({ data: { ...input, structure: json(input.structure) || '{}', triggerTags: json(input.triggerTags), avoidWhen: json(input.avoidWhen), examples: json(input.examples) } })
  }

  update(id: string, input: any) {
    return prisma.writingTemplate.update({ where: { id }, data: { ...input, structure: input.structure !== undefined ? json(input.structure) : undefined, triggerTags: input.triggerTags !== undefined ? json(input.triggerTags) : undefined, avoidWhen: input.avoidWhen !== undefined ? json(input.avoidWhen) : undefined, examples: input.examples !== undefined ? json(input.examples) : undefined } })
  }

  seedDefaultTemplates() { return v25SeedDataService.seedDefaults() }

  async getTemplatesForChapter(input: { projectId: string; genre: string; chapterNo: number; outlineText: string; activeConflicts?: any[]; activeForeshadowing?: any[]; limit?: number }) {
    const rows = await prisma.writingTemplate.findMany({
      where: { isActive: true, OR: [{ genre: input.genre }, { genre: '通用' }, { genre: null }] },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take: 30,
    })
    const queryText = [input.outlineText, JSON.stringify(input.activeConflicts || []), JSON.stringify(input.activeForeshadowing || [])].join('\n')
    const scored = rows.map(row => {
      const tags = parseJson<string[]>(row.triggerTags, [])
      const score = row.priority + (containsAny(queryText, tags) ? 5 : 0)
      return { row, score }
    })
    scored.sort((a, b) => b.score - a.score)
    return scored.slice(0, input.limit || 5).map(item => item.row)
  }

  logUsage(input: { projectId: string; chapterNo?: number; templateId: string; stage: string; effectNote?: string }) {
    return prisma.templateUsageLog.create({ data: input })
  }
}

export class StyleCorpusService {
  list(query: any = {}) {
    return prisma.styleCorpus.findMany({
      where: { isActive: query.includeInactive ? undefined : true, projectId: query.projectId, genre: query.genre, styleName: query.styleName, contentType: query.contentType },
      orderBy: [{ updatedAt: 'desc' }],
    })
  }

  create(input: any) { return prisma.styleCorpus.create({ data: { ...input, tags: json(input.tags) } }) }
  update(id: string, input: any) { return prisma.styleCorpus.update({ where: { id }, data: { ...input, tags: input.tags !== undefined ? json(input.tags) : undefined } }) }

  async getStyleForProject(input: { projectId: string; genre: string; styleName?: string; contentType?: string; limit?: number }) {
    return prisma.styleCorpus.findMany({
      where: {
        isActive: true,
        contentType: input.contentType,
        OR: [
          { projectId: input.projectId },
          { projectId: null, genre: input.genre },
          { projectId: null, genre: '通用' },
          ...(input.styleName ? [{ projectId: null, styleName: input.styleName }] : []),
        ],
      },
      orderBy: [{ updatedAt: 'desc' }],
      take: input.limit || 5,
    })
  }
}

export class ExperienceRuleService {
  list(query: any = {}) {
    return prisma.experienceRule.findMany({
      where: { isActive: query.includeInactive ? undefined : true, genre: query.genre, applyStage: query.applyStage, ruleCategory: query.ruleCategory },
      orderBy: [{ weight: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  create(input: any) { return prisma.experienceRule.create({ data: input }) }
  update(id: string, input: any) { return prisma.experienceRule.update({ where: { id }, data: input }) }
  seedDefaultRules() { return v25SeedDataService.seedDefaults() }

  async getRulesForGeneration(input: { genre: string; stage: 'outline' | 'chapter' | 'review' | 'polish'; categories?: string[]; limit?: number }) {
    const stageMap: Record<string, string[]> = {
      outline: ['OUTLINE', 'BEFORE_GENERATION'],
      chapter: ['BEFORE_GENERATION', 'AFTER_GENERATION'],
      review: ['AFTER_GENERATION'],
      polish: ['POLISH'],
    }
    return prisma.experienceRule.findMany({
      where: {
        isActive: true,
        applyStage: { in: stageMap[input.stage] || [] },
        ruleCategory: input.categories?.length ? { in: input.categories } : undefined,
        OR: [{ genre: input.genre }, { genre: '通用' }, { genre: null }],
      },
      orderBy: [{ weight: 'desc' }, { updatedAt: 'desc' }],
      take: input.limit || 10,
    })
  }
}

export class TensionCurveService {
  async createOrUpdatePoint(input: { projectId: string; chapterNo: number }) {
    const chapter = await chapterRepository.findByProjectAndNo(input.projectId, input.chapterNo)
    const review = chapter ? await prisma.chapterReview.findFirst({ where: { chapterId: chapter.id }, orderBy: { createdAt: 'desc' } }) : null
    const evaluation = await experienceEvaluationService.getByChapter(input.projectId, input.chapterNo)
    const reviewScore = review?.overallScore || 75
    const expScore = evaluation?.overallScore || 75
    const conflictLevel = Math.min(100, Math.round((evaluation?.conflictScore || reviewScore) * 0.9))
    const coolPointLevel = Math.min(100, Math.round((evaluation?.coolPointScore || expScore) * 0.9))
    const hookLevel = Math.min(100, Math.round((evaluation?.hookScore || reviewScore) * 0.9))
    const overallTension = Math.round((conflictLevel + coolPointLevel + hookLevel + (evaluation?.rhythmScore || expScore)) / 4)
    const suggestions = evaluation?.suggestions || json(['保持冲突递进', '章节末尾继续保留钩子'])
    return prisma.tensionCurvePoint.upsert({
      where: { projectId_chapterNo: { projectId: input.projectId, chapterNo: input.chapterNo } },
      update: {
        chapterId: chapter?.id,
        conflictLevel,
        coolPointLevel,
        crisisLevel: Math.min(100, conflictLevel + 5),
        emotionLevel: Math.min(100, Math.round(expScore * 0.85)),
        infoDensity: Math.min(100, Math.round(reviewScore * 0.8)),
        hookLevel,
        overallTension,
        analysis: `第${input.chapterNo}章张力 ${overallTension}，主要由冲突、爽点和结尾钩子共同构成。`,
        suggestions,
      },
      create: {
        projectId: input.projectId,
        chapterId: chapter?.id,
        chapterNo: input.chapterNo,
        conflictLevel,
        coolPointLevel,
        crisisLevel: Math.min(100, conflictLevel + 5),
        emotionLevel: Math.min(100, Math.round(expScore * 0.85)),
        infoDensity: Math.min(100, Math.round(reviewScore * 0.8)),
        hookLevel,
        overallTension,
        analysis: `第${input.chapterNo}章张力 ${overallTension}，主要由冲突、爽点和结尾钩子共同构成。`,
        suggestions,
      },
    })
  }

  listByProject(projectId: string) {
    return prisma.tensionCurvePoint.findMany({ where: { projectId }, orderBy: { chapterNo: 'asc' } })
  }

  async analyzeRecentTension(input: { projectId: string; chapterNo?: number; windowSize?: number }) {
    const points = await prisma.tensionCurvePoint.findMany({
      where: { projectId: input.projectId, ...(input.chapterNo ? { chapterNo: { lte: input.chapterNo } } : {}) },
      orderBy: { chapterNo: 'desc' },
      take: input.windowSize || 5,
    })
    const ordered = [...points].reverse()
    const averageTension = ordered.length ? Math.round(ordered.reduce((sum, p) => sum + p.overallTension, 0) / ordered.length) : 0
    const first = ordered[0]?.overallTension || 0
    const last = ordered[ordered.length - 1]?.overallTension || 0
    const diff = last - first
    const trend = ordered.length < 2 ? 'flat' : Math.abs(diff) < 5 ? 'flat' : diff > 0 ? 'rising' : 'falling'
    const problems = averageTension < 65 ? ['最近章节整体张力偏低'] : []
    const suggestions = trend === 'falling' ? ['下一章建议提高外部危机或制造关系翻转'] : ['保持当前张力节奏，并在章末继续增强钩子']
    return { averageTension, trend, problems, suggestions, points: ordered }
  }
}

export class RetrievalService {
  async retrieveForChapterGeneration(input: { projectId: string; chapterNo: number }) {
    const project = await prisma.novelProject.findUnique({ where: { id: input.projectId }, include: { outlines: { where: { chapterNo: input.chapterNo } } } })
    if (!project) throw new Error('Project not found: ' + input.projectId)
    const outlineText = JSON.stringify(project.outlines[0] || {})
    const tags = [project.genre, project.style, outlineText]
    const [knowledgeEntries, genreRules, writingTemplates, styleCorpus, experienceRules, recentTensionPoints] = await Promise.all([
      knowledgeBaseService.getForGeneration({ projectId: input.projectId, genre: project.genre, tags, limit: 8 }),
      genreRuleService.getRulesForStage({ genre: project.genre, stage: 'chapter' }),
      writingTemplateService.getTemplatesForChapter({ projectId: input.projectId, genre: project.genre, chapterNo: input.chapterNo, outlineText, limit: 5 }),
      styleCorpusService.getStyleForProject({ projectId: input.projectId, genre: project.genre, styleName: project.style, limit: 4 }),
      experienceRuleService.getRulesForGeneration({ genre: project.genre, stage: 'chapter', limit: 8 }),
      prisma.tensionCurvePoint.findMany({ where: { projectId: input.projectId, chapterNo: { lt: input.chapterNo } }, orderBy: { chapterNo: 'desc' }, take: 5 }),
    ])
    const result = {
      knowledgeEntries,
      genreRules,
      writingTemplates,
      styleCorpus,
      experienceRules,
      recentTensionPoints,
      retrievalMeta: {
        query: `${project.genre}/${project.style}/chapter-${input.chapterNo}`,
        matchedTags: [project.genre, project.style],
        resultCount: knowledgeEntries.length + genreRules.length + writingTemplates.length + styleCorpus.length + experienceRules.length + recentTensionPoints.length,
      },
    }
    await prisma.retrievalLog.create({
      data: {
        projectId: input.projectId,
        stage: 'RETRIEVAL_FOR_CHAPTER',
        query: result.retrievalMeta.query,
        resultSummary: `knowledge=${knowledgeEntries.length}, rules=${genreRules.length}, templates=${writingTemplates.length}`,
        resultIds: json({
          knowledgeEntries: knowledgeEntries.map(x => x.id),
          genreRules: genreRules.map(x => x.id),
          writingTemplates: writingTemplates.map(x => x.id),
          styleCorpus: styleCorpus.map(x => x.id),
          experienceRules: experienceRules.map(x => x.id),
        }),
      },
    })
    return result
  }

  retrieveForReview(input: { projectId: string; chapterNo: number }) {
    return this.retrieveForChapterGeneration(input)
  }

  retrieveForPolish(input: { projectId: string; chapterNo: number }) {
    return this.retrieveForChapterGeneration(input)
  }
}

export class ExperienceEvaluationService {
  async evaluateChapter(input: { projectId: string; chapterNo: number }) {
    const chapter = await chapterRepository.findByProjectAndNo(input.projectId, input.chapterNo)
    if (!chapter) throw new Error('Chapter not found: ' + input.chapterNo)
    const retrieval = await retrievalService.retrieveForReview(input)
    const prompt = promptService.render('experience_evaluate', {
      chapterNo: String(input.chapterNo),
      chapterContent: chapter.polishedContent || chapter.content,
      experienceRules: JSON.stringify(retrieval.experienceRules),
      genreRules: JSON.stringify(retrieval.genreRules),
      writingTemplates: JSON.stringify(retrieval.writingTemplates),
    })
    const result = await llmClient.generate({ stage: 'experience_evaluate', prompt })
    const parsed = parseAndFixJson(result.rawText)
    const fallback = {
      overallScore: 82,
      coolPointScore: 84,
      conflictScore: 80,
      rhythmScore: 82,
      hookScore: 86,
      characterScore: 80,
      commercialScore: 83,
      problems: ['部分冲突升级仍可更具体'],
      suggestions: ['加强现场反应', '提高章末钩子的危险感'],
      matchedRules: retrieval.experienceRules.slice(0, 5).map(r => r.ruleName),
      usedTemplates: retrieval.writingTemplates.slice(0, 3).map(t => t.name),
    }
    const data = normalizeExperienceEvaluation(parsed.success ? { ...fallback, ...(parsed.parsed as any) } : fallback)
    await aiLogRepository.create({ projectId: input.projectId, stage: 'EXPERIENCE_EVALUATE', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: parsed.success, errorMessage: parsed.success ? undefined : 'JSON parse failed; fallback used', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
    return prisma.experienceEvaluation.create({
      data: {
        projectId: input.projectId,
        chapterId: chapter.id,
        chapterNo: input.chapterNo,
        overallScore: normalizeExperienceScore(data.overallScore) || 0,
        coolPointScore: normalizeExperienceScore(data.coolPointScore),
        conflictScore: normalizeExperienceScore(data.conflictScore),
        rhythmScore: normalizeExperienceScore(data.rhythmScore),
        hookScore: normalizeExperienceScore(data.hookScore),
        characterScore: normalizeExperienceScore(data.characterScore),
        commercialScore: normalizeExperienceScore(data.commercialScore),
        problems: json(data.problems),
        suggestions: json(data.suggestions),
        matchedRules: json(data.matchedRules),
        usedTemplates: json(data.usedTemplates),
        rawResponse: result.rawText,
      },
    })
  }

  async getByChapter(projectId: string, chapterNo: number) {
    const row = await prisma.experienceEvaluation.findFirst({ where: { projectId, chapterNo }, orderBy: { createdAt: 'desc' } })
    return normalizeExperienceEvaluation(row)
  }

  async listByProject(projectId: string) {
    const rows = await prisma.experienceEvaluation.findMany({ where: { projectId }, orderBy: [{ chapterNo: 'asc' }, { createdAt: 'desc' }] })
    return rows.map((row) => normalizeExperienceEvaluation(row))
  }
}

export class CreativeAnalysisService {
  async getLatest(projectId: string) {
    const logs = await aiLogRepository.findByProjectId(projectId)
    const latest = logs.find((log: any) => log.stage === 'CREATIVE_ANALYSIS_GENERATE' && log.success)
    return latest?.parsedResult ? parseJson(latest.parsedResult, null) : null
  }

  async generate(projectId: string) {
    const [project, evaluations, tensionAnalysis] = await Promise.all([
      prisma.novelProject.findUnique({ where: { id: projectId }, include: { concepts: true, worldSetting: true, characters: true } }),
      experienceEvaluationService.listByProject(projectId),
      tensionCurveService.analyzeRecentTension({ projectId, windowSize: 8 }),
    ])
    if (!project) throw new Error('Project not found: ' + projectId)
    const prompt = promptService.render('creative_analysis', {
      project: JSON.stringify(project),
      evaluations: JSON.stringify(evaluations),
      tensionAnalysis: JSON.stringify(tensionAnalysis),
    })
    const result = await llmClient.generate({ stage: 'creative_analysis', prompt })
    const parsed = parseAndFixJson(result.rawText)
    const fallback = {
      summary: `${project.title || '当前项目'}当前题材为${project.genre}，建议继续强化核心爽点和章节钩子。`,
      strengths: ['主线目标清晰', '已有章节记忆和张力数据可用'],
      risks: tensionAnalysis.problems,
      nextChapterSuggestions: tensionAnalysis.suggestions.concat(['下一章至少安排一次明确冲突升级']),
      tensionAnalysis,
    }
    const data = parsed.success ? { ...fallback, ...(parsed.parsed as any) } : fallback
    await aiLogRepository.create({ projectId, stage: 'CREATIVE_ANALYSIS_GENERATE', prompt, rawResponse: result.rawText, parsedResult: JSON.stringify(data), success: parsed.success, errorMessage: parsed.success ? undefined : 'JSON parse failed; fallback used', modelName: result.modelName, provider: result.provider, durationMs: result.durationMs })
    return data
  }
}

export const v25SeedDataService = new V25SeedDataService()
export const knowledgeBaseService = new KnowledgeBaseService()
export const genreRuleService = new GenreRuleService()
export const writingTemplateService = new WritingTemplateService()
export const styleCorpusService = new StyleCorpusService()
export const experienceRuleService = new ExperienceRuleService()
export const retrievalService = new RetrievalService()
export const experienceEvaluationService = new ExperienceEvaluationService()
export const tensionCurveService = new TensionCurveService()
export const creativeAnalysisService = new CreativeAnalysisService()
