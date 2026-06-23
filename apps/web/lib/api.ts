import type {
  ProjectDto as Project,
  ConstraintDto as Constraint,
  ChapterSummaryDto as ChapterSummary,
  StoryEventDto as StoryEvent,
  CharacterStateDto as CharacterState,
  ForeshadowingItemDto as ForeshadowingItem,
  TemporalStateDto as TemporalState,
  EventLogEntryDto as EventLogEntry,
  StateSnapshotEntryDto as StateSnapshotEntry,
  ChapterVersionEntryDto as ChapterVersionEntry,
  MemoryPipelineResultDto as MemoryPipelineResult,
  LLMSettingsDto,
  LLMSettingsTestResult,
  UpdateLLMSettingsInput,
  ExperienceEvaluationDto as ExperienceEvaluation,
  TensionCurvePointDto as TensionCurvePoint,
  ScenePlanDto as ScenePlan,
  SceneDraftDto as SceneDraft,
  SceneLoopRunDto as SceneLoopRun,
  ChapterCompositionDto as ChapterComposition,
  SceneDetailDto as SceneDetail,
  DashboardDto,
  WorkflowRecoveryDto as WorkflowRecovery,
  ApplyRiskSuggestionResult,
  RiskSuggestionDto as RiskSuggestion,
  CreateProjectInput as SharedCreateProjectInput,
  UpdateProjectInput as SharedUpdateProjectInput,
  CreateConstraintInput as SharedCreateConstraintInput,
  KnowledgeEntryDto,
  GenreRuleDto,
  WritingTemplateDto,
  StyleCorpusDto,
  ExperienceRuleDto,
  ConceptDto,
  CharacterDto,
  SettingDto,
  OutlineDto,
  ResetTargetStage,
  QualityRunDto,
  QualityDecisionAction,
  LLMRoleConfigDto,
  StoryCanonFactDto,
} from '@novel-agent/shared'

import type {
  ChapterDto,
  ProjectWithChaptersDto,
  ReviewData,
  ChapterReviewState,
  AiGenerationLog,
  EventFilters,
  EventLogFilters,
  KnowledgeFilters,
  GenreRuleFilters,
  WritingTemplateFilters,
  StyleCorpusFilters,
  ExperienceRuleFilters,
  SceneLoopOptions,
  CreateSnapshotInput,
  PostProcessResult,
} from './api-types'

// --- Pagination support ---
export interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: PaginationInfo
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api'

interface ApiEnvelope {
  success: boolean
  data?: unknown
  error?: { message?: string }
}

export async function apiFetch<T>(path: string, options?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const headers = new Headers(options?.headers)
  if (options?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const controller = new AbortController()
  const timeout = options?.timeoutMs || 300_000 // default 5 minutes
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(API_BASE + path, {
      ...options,
      headers,
      signal: controller.signal,
    })
    clearTimeout(timer)
    const text = await res.text()
    let data: ApiEnvelope
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      throw new Error('API 返回非 JSON 响应，请检查服务地址：' + API_BASE + path)
    }
    if (!res.ok) throw new Error(data.error?.message || 'API 请求失败：HTTP ' + res.status)
    if (!data.success) throw new Error(data.error?.message || 'API Error')
    return data.data as T
  } catch (e: unknown) {
    clearTimeout(timer)
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('请求超时，请稍后刷新页面查看最新进度')
    }
    throw e
  }
}

/** Fetch paginated endpoint — returns { data, pagination } */
async function apiFetchPaginated<T>(path: string, options?: RequestInit & { timeoutMs?: number }): Promise<PaginatedResponse<T>> {
  const headers = new Headers(options?.headers)
  if (options?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const controller = new AbortController()
  const timeout = options?.timeoutMs || 300_000
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(API_BASE + path, { ...options, headers, signal: controller.signal })
    clearTimeout(timer)
    const text = await res.text()
    let envelope: ApiEnvelope & { pagination?: PaginationInfo }
    try {
      envelope = text ? JSON.parse(text) : {}
    } catch {
      throw new Error('API 返回非 JSON 响应')
    }
    if (!res.ok) throw new Error(envelope.error?.message || 'API 请求失败：HTTP ' + res.status)
    if (!envelope.success) throw new Error(envelope.error?.message || 'API Error')
    return {
      data: (envelope.data as T[]) || [],
      pagination: envelope.pagination || { page: 1, limit: 50, total: 0, totalPages: 0 },
    }
  } catch (e: unknown) {
    clearTimeout(timer)
    if (e instanceof Error && e.name === 'AbortError') throw new Error('请求超时')
    throw e
  }
}

export const api = {
  // ===== Projects =====
  createProject: (input: SharedCreateProjectInput) => apiFetch<Project>('/projects', { method: 'POST', body: JSON.stringify(input) }),
  getProject: (id: string) => apiFetch<ProjectWithChaptersDto>('/projects/' + id),
  getProjectDashboard: (id: string) => apiFetch<DashboardDto>('/projects/' + id + '/dashboard'),
  getRiskSuggestions: (id: string) => apiFetch<RiskSuggestion[]>('/projects/' + id + '/risk-suggestions'),
  applyRiskSuggestion: (id: string, suggestionId: string) =>
    apiFetch<ApplyRiskSuggestionResult>('/projects/' + id + '/risk-suggestions/' + encodeURIComponent(suggestionId) + '/apply', { method: 'POST' }),
  listProjects: (params?: { page?: number; limit?: number }) => {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString() : ''
    return apiFetch<Project[]>('/projects' + qs)
  },
  listProjectsPaginated: (params?: { page?: number; limit?: number }) => {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString() : ''
    return apiFetchPaginated<Project>('/projects' + qs)
  },
  exportChaptersUrl: (id: string) => API_BASE + '/projects/' + id + '/export/chapters',
  updateProject: (id: string, input: SharedUpdateProjectInput) => apiFetch<Project>('/projects/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  recoverWorkflowState: (id: string) => apiFetch<WorkflowRecovery>('/projects/' + id + '/recover-workflow-state', { method: 'POST' }),
  resetToStage: (id: string, targetStage: ResetTargetStage) => apiFetch<Project>('/projects/' + id + '/reset-to-stage', { method: 'POST', body: JSON.stringify({ targetStage }) }),

  // ===== Constraints =====
  getConstraints: (id: string) => apiFetch<Constraint[]>('/projects/' + id + '/constraints'),
  addConstraint: (id: string, input: SharedCreateConstraintInput) => apiFetch<Constraint>('/projects/' + id + '/constraints', { method: 'POST', body: JSON.stringify(input) }),
  updateConstraint: (id: string, constraintId: string, input: { content?: string; isActive?: boolean }) =>
    apiFetch<Constraint>('/projects/' + id + '/constraints/' + encodeURIComponent(constraintId), { method: 'PATCH', body: JSON.stringify(input) }),
  deleteConstraint: (id: string, constraintId: string) =>
    apiFetch<void>('/projects/' + id + '/constraints/' + encodeURIComponent(constraintId), { method: 'DELETE' }),

  // ===== Concepts =====
  generateConcepts: (id: string) => apiFetch<ConceptDto[]>('/projects/' + id + '/concepts/generate', { method: 'POST' }),
  getConcepts: (id: string) => apiFetch<ConceptDto[]>('/projects/' + id + '/concepts'),
  selectConcept: (id: string, conceptId: string) => apiFetch<Project>('/projects/' + id + '/concepts/' + encodeURIComponent(conceptId) + '/select', { method: 'POST' }),

  // ===== World Setting =====
  generateSetting: (id: string) => apiFetch<SettingDto>('/projects/' + id + '/settings/generate', { method: 'POST' }),
  getSetting: (id: string) => apiFetch<SettingDto>('/projects/' + id + '/settings'),

  // ===== Characters =====
  generateCharacters: (id: string) => apiFetch<CharacterDto[]>('/projects/' + id + '/characters/generate', { method: 'POST' }),
  getCharacters: (id: string) => apiFetch<CharacterDto[]>('/projects/' + id + '/characters'),
  addCharacter: (id: string, input: { name: string; role: string; requirement?: string }) =>
    apiFetch<CharacterDto>('/projects/' + id + '/characters/add', { method: 'POST', body: JSON.stringify(input) }),
  updateCharacter: (id: string, characterId: string, input: Partial<CharacterDto>) =>
    apiFetch<CharacterDto>('/projects/' + id + '/characters/' + encodeURIComponent(characterId), { method: 'PATCH', body: JSON.stringify(input) }),
  deleteCharacter: (id: string, characterId: string) =>
    apiFetch<{ success: boolean }>('/projects/' + id + '/characters/' + encodeURIComponent(characterId), { method: 'DELETE' }),

  // ===== Outlines =====
  generateOutlines: (id: string) => apiFetch<OutlineDto[]>('/projects/' + id + '/outlines/generate', { method: 'POST' }),
  getOutlines: (id: string, params?: { page?: number; limit?: number }) => {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString() : ''
    return apiFetch<OutlineDto[]>('/projects/' + id + '/outlines' + qs)
  },
  extendOutlines: (id: string, input?: { startChapterNo?: number; count?: number }) =>
    apiFetch<OutlineDto[]>('/projects/' + id + '/outlines/extend', { method: 'POST', body: JSON.stringify(input || { count: 30 }) }),
  updateOutline: (id: string, outlineId: string, input: Partial<OutlineDto>) =>
    apiFetch<OutlineDto>('/projects/' + id + '/outlines/' + encodeURIComponent(outlineId), { method: 'PATCH', body: JSON.stringify(input) }),

  // ===== Chapters =====
  generateChapter: (id: string, input: { chapterNo: number; mode?: 'chapter' | 'scene' }) =>
    apiFetch<ChapterDto>('/projects/' + id + '/chapters/generate', { method: 'POST', body: JSON.stringify(input) }),
  getChapters: (id: string, params?: { page?: number; limit?: number }) => {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString() : ''
    return apiFetch<ChapterDto[]>('/projects/' + id + '/chapters' + qs)
  },
  getChapter: (id: string, chapterNo: number) => apiFetch<ChapterDto>('/projects/' + id + '/chapters/' + chapterNo),
  getChapterReviewState: (id: string, chapterNo: number) =>
    apiFetch<ChapterReviewState>('/projects/' + id + '/chapters/' + chapterNo + '/review-state'),
  reviewChapter: (id: string, chapterNo: number) =>
    apiFetch<{ review?: ReviewData }>('/projects/' + id + '/chapters/' + chapterNo + '/review', { method: 'POST', timeoutMs: 600_000 }),
  reviewPolishedChapter: (id: string, chapterNo: number) =>
    apiFetch<{ review?: ReviewData }>('/projects/' + id + '/chapters/' + chapterNo + '/review-polished', { method: 'POST', timeoutMs: 600_000 }),
  polishChapter: (id: string, chapterNo: number) =>
    apiFetch<ChapterDto>('/projects/' + id + '/chapters/' + chapterNo + '/polish', { method: 'POST', timeoutMs: 600_000 }),
  acceptChapter: (id: string, chapterNo: number) =>
    apiFetch<PostProcessResult>('/projects/' + id + '/chapters/' + chapterNo + '/accept', { method: 'POST', timeoutMs: 600_000 }),
  acceptOriginalChapter: (id: string, chapterNo: number) =>
    apiFetch<PostProcessResult>('/projects/' + id + '/chapters/' + chapterNo + '/accept-original', { method: 'POST', timeoutMs: 600_000 }),
  useOriginalFinal: (id: string, chapterNo: number) =>
    apiFetch<PostProcessResult>('/projects/' + id + '/chapters/' + chapterNo + '/use-original-final', { method: 'POST', timeoutMs: 600_000 }),
  repolishHistorical: (id: string, chapterNo: number) =>
    apiFetch<PostProcessResult>('/projects/' + id + '/chapters/' + chapterNo + '/repolish-historical', { method: 'POST', timeoutMs: 600_000 }),

  // ===== Quality Pipeline =====
  startQualityRun: (id: string, chapterNo: number, mode: 'chapter' | 'scene' = 'chapter') =>
    apiFetch<QualityRunDto>('/projects/' + id + '/chapters/' + chapterNo + '/quality-runs', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),
  getQualityRun: (id: string, runId: string) =>
    apiFetch<QualityRunDto>('/projects/' + id + '/quality-runs/' + runId),
  getQualityRuns: (id: string) =>
    apiFetch<QualityRunDto[]>('/projects/' + id + '/quality-runs'),
  getActiveQualityRuns: () =>
    apiFetch<Array<QualityRunDto & { project?: { title?: string } }>>('/quality-runs/active'),
  retryQualityRun: (id: string, runId: string) =>
    apiFetch<QualityRunDto>('/projects/' + id + '/quality-runs/' + runId + '/retry', { method: 'POST' }),
  cancelQualityRun: (id: string, runId: string) =>
    apiFetch<QualityRunDto>('/projects/' + id + '/quality-runs/' + runId + '/cancel', { method: 'POST' }),
  decideQualityRun: (id: string, runId: string, input: { action: QualityDecisionAction; overrideReason?: string }) =>
    apiFetch<QualityRunDto>('/projects/' + id + '/quality-runs/' + runId + '/decision', {
      method: 'POST',
      body: JSON.stringify(input),
      timeoutMs: 600_000,
    }),
  getCanonFacts: (id: string) =>
    apiFetch<StoryCanonFactDto[]>('/projects/' + id + '/canon-facts'),

  // ===== Continuation / Next Chapter =====
  generateNextChapter: (id: string, mode?: 'chapter' | 'scene') =>
    apiFetch<ChapterDto>('/projects/' + id + '/chapters/next', { method: 'POST', body: JSON.stringify(mode ? { mode } : {}), timeoutMs: 600_000 }),
  batchGenerateChapters: (id: string, count: 1 | 3 | 5, options?: { mode?: 'chapter' | 'scene'; autoAcceptPolished?: boolean }) =>
    apiFetch<Array<{ chapterNo: number; status: string }>>('/projects/' + id + '/chapters/batch', {
      method: 'POST',
      body: JSON.stringify({ count, ...options }),
      timeoutMs: 600_000,
    }),

  // ===== Post-processing =====
  postProcessChapter: (id: string, chapterNo: number) =>
    apiFetch<{ pipelineResult?: MemoryPipelineResult }>('/projects/' + id + '/chapters/' + chapterNo + '/post-process', { method: 'POST' }),
  postProcessSingleStep: (id: string, chapterNo: number, step: string) =>
    apiFetch<unknown>('/projects/' + id + '/chapters/' + chapterNo + '/post-process/' + encodeURIComponent(step), { method: 'POST' }),
  retryPostProcess: (id: string, chapterNo: number) =>
    apiFetch<{ pipelineResult?: MemoryPipelineResult }>('/projects/' + id + '/chapters/' + chapterNo + '/post-process', { method: 'POST' }),

  // ===== Allowed Actions =====
  getAllowedActions: (id: string) => apiFetch<{ actions: string[]; allowedTransitions: string[]; currentStatus: string }>('/projects/' + id + '/allowed-actions'),

  // ===== Memory / Summaries =====
  getSummaries: (id: string) => apiFetch<ChapterSummary[]>('/projects/' + id + '/summaries'),
  getSummary: (id: string, chapterNo: number) => apiFetch<ChapterSummary>('/projects/' + id + '/summaries/' + chapterNo),
  getEvents: (id: string, filters?: EventFilters) => {
    const params = new URLSearchParams()
    if (filters?.chapterNo) params.set('chapterNo', String(filters.chapterNo))
    if (filters?.eventType) params.set('eventType', filters.eventType)
    if (filters?.importance) params.set('importance', String(filters.importance))
    const qs = params.toString()
    return apiFetch<StoryEvent[]>('/projects/' + id + '/events' + (qs ? '?' + qs : ''))
  },
  updateEvent: (id: string, eventId: string, input: { isResolved?: boolean }) =>
    apiFetch<StoryEvent>('/projects/' + id + '/events/' + encodeURIComponent(eventId), { method: 'PATCH', body: JSON.stringify(input) }),
  getCharacterStates: (id: string, characterName?: string) => {
    const qs = characterName ? '?characterName=' + encodeURIComponent(characterName) : ''
    return apiFetch<CharacterState[]>('/projects/' + id + '/character-states' + qs)
  },
  getForeshadowing: (id: string, status?: string) => {
    const qs = status ? '?status=' + status : ''
    return apiFetch<ForeshadowingItem[]>('/projects/' + id + '/foreshadowing' + qs)
  },
  updateForeshadowing: (id: string, itemId: string, input: { status?: string; resolvedChapterNo?: number }) =>
    apiFetch<ForeshadowingItem>('/projects/' + id + '/foreshadowing/' + encodeURIComponent(itemId), { method: 'PATCH', body: JSON.stringify(input) }),

  // ===== V2.0 Temporal / EventLog / Snapshots =====
  getTemporalState: (id: string) => apiFetch<TemporalState>('/projects/' + id + '/temporal-state'),
  rebuildTemporalState: (id: string) => apiFetch<TemporalState>('/projects/' + id + '/temporal-state/rebuild', { method: 'POST' }),
  getEventLogs: (id: string, filters?: EventLogFilters) => {
    const params = new URLSearchParams()
    if (filters?.chapterNo) params.set('chapterNo', String(filters.chapterNo))
    if (filters?.eventType) params.set('eventType', filters.eventType)
    if (filters?.minImportance) params.set('minImportance', String(filters.minImportance))
    if (filters?.characterName) params.set('characterName', filters.characterName)
    if (filters?.limit) params.set('limit', String(filters.limit))
    const qs = params.toString()
    return apiFetch<EventLogEntry[]>('/projects/' + id + '/event-logs' + (qs ? '?' + qs : ''))
  },
  getEventLog: (id: string, eventId: string) => apiFetch<EventLogEntry>('/projects/' + id + '/event-logs/' + eventId),
  getSnapshots: (id: string) => apiFetch<StateSnapshotEntry[]>('/projects/' + id + '/snapshots'),
  createSnapshot: (id: string, input: CreateSnapshotInput) => apiFetch<StateSnapshotEntry>('/projects/' + id + '/snapshots', { method: 'POST', body: JSON.stringify(input) }),
  getSnapshot: (id: string, snapshotId: string) => apiFetch<StateSnapshotEntry>('/projects/' + id + '/snapshots/' + snapshotId),
  getChapterVersions: (id: string, chapterNo: number) => apiFetch<ChapterVersionEntry[]>('/projects/' + id + '/chapters/' + chapterNo + '/versions'),
  restoreChapterVersion: (id: string, chapterNo: number, versionId: string) => apiFetch<ChapterVersionEntry>('/projects/' + id + '/chapters/' + chapterNo + '/versions/' + versionId + '/restore', { method: 'POST' }),
  getLiveStateCache: (id: string) => apiFetch<Record<string, unknown>>('/projects/' + id + '/live-state-cache'),
  refreshLiveStateCache: (id: string) => apiFetch<Record<string, unknown>>('/projects/' + id + '/live-state-cache/refresh', { method: 'POST' }),

  // ===== Logs =====
  getLogs: (id: string) => apiFetch<AiGenerationLog[]>('/projects/' + id + '/logs'),

  // ===== LLM Settings =====
  getLLMSettings: () => apiFetch<LLMSettingsDto>('/llm-settings'),
  saveLLMSettings: (input: UpdateLLMSettingsInput) => apiFetch<LLMSettingsDto>('/llm-settings', { method: 'PUT', body: JSON.stringify(input) }),
  testLLMSettings: (input?: UpdateLLMSettingsInput) => apiFetch<LLMSettingsTestResult>('/llm-settings/test', { method: 'POST', body: JSON.stringify(input || {}) }),
  getLLMRoleConfigs: () => apiFetch<LLMRoleConfigDto[]>('/llm-settings/roles'),
  saveLLMRoleConfigs: (roles: Array<{
    role: LLMRoleConfigDto['role']
    provider?: string | null
    model?: string | null
    temperature?: number | null
    maxTokens?: number | null
    inputPricePerMillion?: number | null
    outputPricePerMillion?: number | null
  }>) =>
    apiFetch<LLMRoleConfigDto[]>('/llm-settings/roles', {
      method: 'PUT',
      body: JSON.stringify({ roles }),
    }),

  // ===== V2.5 Knowledge =====
  seedV25Defaults: () => apiFetch<Record<string, unknown>>('/v25/seed', { method: 'POST' }),
  getKnowledge: (filters?: KnowledgeFilters) => {
    const params = new URLSearchParams()
    if (filters?.scope) params.set('scope', filters.scope)
    if (filters?.category) params.set('category', filters.category)
    const qs = params.toString()
    return apiFetch<KnowledgeEntryDto[]>('/knowledge' + (qs ? '?' + qs : ''))
  },
  createKnowledge: (input: Record<string, unknown>) => apiFetch<KnowledgeEntryDto>('/knowledge', { method: 'POST', body: JSON.stringify(input) }),
  updateKnowledge: (id: string, input: Record<string, unknown>) => apiFetch<KnowledgeEntryDto>('/knowledge/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteKnowledge: (id: string) => apiFetch<{ success: boolean }>('/knowledge/' + id, { method: 'DELETE' }),
  getGenreRules: (filters?: GenreRuleFilters) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.ruleType) params.set('ruleType', filters.ruleType)
    const qs = params.toString()
    return apiFetch<GenreRuleDto[]>('/genre-rules' + (qs ? '?' + qs : ''))
  },
  createGenreRule: (input: Record<string, unknown>) => apiFetch<GenreRuleDto>('/genre-rules', { method: 'POST', body: JSON.stringify(input) }),
  updateGenreRule: (id: string, input: Record<string, unknown>) => apiFetch<GenreRuleDto>('/genre-rules/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteGenreRule: (id: string) => apiFetch<{ success: boolean }>('/genre-rules/' + id, { method: 'DELETE' }),
  getWritingTemplates: (filters?: WritingTemplateFilters) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.templateType) params.set('templateType', filters.templateType)
    const qs = params.toString()
    return apiFetch<WritingTemplateDto[]>('/writing-templates' + (qs ? '?' + qs : ''))
  },
  createWritingTemplate: (input: Record<string, unknown>) => apiFetch<WritingTemplateDto>('/writing-templates', { method: 'POST', body: JSON.stringify(input) }),
  updateWritingTemplate: (id: string, input: Record<string, unknown>) => apiFetch<WritingTemplateDto>('/writing-templates/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteWritingTemplate: (id: string) => apiFetch<{ success: boolean }>('/writing-templates/' + id, { method: 'DELETE' }),
  getStyleCorpus: (filters?: StyleCorpusFilters) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.styleName) params.set('styleName', filters.styleName)
    const qs = params.toString()
    return apiFetch<StyleCorpusDto[]>('/style-corpus' + (qs ? '?' + qs : ''))
  },
  createStyleCorpus: (input: Record<string, unknown>) => apiFetch<StyleCorpusDto>('/style-corpus', { method: 'POST', body: JSON.stringify(input) }),
  updateStyleCorpus: (id: string, input: Record<string, unknown>) => apiFetch<StyleCorpusDto>('/style-corpus/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteStyleCorpus: (id: string) => apiFetch<{ success: boolean }>('/style-corpus/' + id, { method: 'DELETE' }),
  getExperienceRules: (filters?: ExperienceRuleFilters) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.applyStage) params.set('applyStage', filters.applyStage)
    const qs = params.toString()
    return apiFetch<ExperienceRuleDto[]>('/experience-rules' + (qs ? '?' + qs : ''))
  },
  createExperienceRule: (input: Record<string, unknown>) => apiFetch<ExperienceRuleDto>('/experience-rules', { method: 'POST', body: JSON.stringify(input) }),
  updateExperienceRule: (id: string, input: Record<string, unknown>) => apiFetch<ExperienceRuleDto>('/experience-rules/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteExperienceRule: (id: string) => apiFetch<{ success: boolean }>('/experience-rules/' + id, { method: 'DELETE' }),

  // ===== V2.5 Experience & Tension =====
  evaluateChapterExperience: (id: string, chapterNo: number) =>
    apiFetch<ExperienceEvaluation>('/projects/' + id + '/chapters/' + chapterNo + '/experience-evaluate', { method: 'POST' }),
  getChapterExperienceEvaluation: (id: string, chapterNo: number) =>
    apiFetch<ExperienceEvaluation | null>('/projects/' + id + '/chapters/' + chapterNo + '/experience-evaluation'),
  getExperienceEvaluations: (id: string) => apiFetch<ExperienceEvaluation[]>('/projects/' + id + '/experience-evaluations'),
  getTensionCurve: (id: string) => apiFetch<TensionCurvePoint[]>('/projects/' + id + '/tension-curve'),
  createTensionCurvePoint: (id: string, chapterNo: number) =>
    apiFetch<TensionCurvePoint>('/projects/' + id + '/chapters/' + chapterNo + '/tension-curve', { method: 'POST' }),
  getTensionAnalysis: (id: string) => apiFetch<Record<string, unknown>>('/projects/' + id + '/tension-analysis'),
  getCreativeAnalysis: (id: string) => apiFetch<Record<string, unknown>>('/projects/' + id + '/creative-analysis'),
  generateCreativeAnalysis: (id: string) => apiFetch<Record<string, unknown>>('/projects/' + id + '/creative-analysis/generate', { method: 'POST' }),

  // ===== V3.0 Scene Generation =====
  planScenes: (id: string, chapterNo: number, forceRegenerate = false) =>
    apiFetch<ScenePlan[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/plan', { method: 'POST', body: JSON.stringify({ forceRegenerate }) }),
  getScenePlans: (id: string, chapterNo: number) => apiFetch<ScenePlan[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/plans'),
  generateScene: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<SceneDraft>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo + '/generate', { method: 'POST' }),
  getSceneDrafts: (id: string, chapterNo: number) => apiFetch<SceneDraft[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/drafts'),
  getSceneDetail: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<SceneDetail>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo),
  validateScene: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<Record<string, unknown>>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo + '/validate', { method: 'POST' }),
  repairScene: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<Record<string, unknown>>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo + '/repair', { method: 'POST' }),
  generateSceneLoop: (id: string, chapterNo: number, options?: SceneLoopOptions) =>
    apiFetch<Record<string, unknown>>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/generate-loop', { method: 'POST', body: JSON.stringify(options || { forceReplan: true, autoCompose: true }) }),
  getSceneLoopRuns: (id: string, chapterNo: number) => apiFetch<SceneLoopRun[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/loop-runs'),
  composeScenes: (id: string, chapterNo: number) =>
    apiFetch<ChapterComposition>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/compose', { method: 'POST' }),
  getSceneComposition: (id: string, chapterNo: number) =>
    apiFetch<ChapterComposition | null>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/composition'),
}
