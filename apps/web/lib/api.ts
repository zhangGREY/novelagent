import type { Project, Constraint, ChapterSummary, StoryEvent, CharacterState, ForeshadowingItem, TemporalState, EventLogEntry, StateSnapshotEntry, ChapterVersionEntry, MemoryPipelineResult, LLMSettingsDto, LLMSettingsTestResult, UpdateLLMSettingsInput, ExperienceEvaluation, TensionCurvePoint } from "./types"

import type { ScenePlan, SceneDraft, SceneLoopRun, ChapterComposition } from "./types"
import type { DashboardDto } from "./types"
import type { WorkflowRecovery } from "./types"
import type { ApplyRiskSuggestionResult, RiskSuggestion } from "./types"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers)
  if (options?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const res = await fetch(API_BASE + path, {
    ...options,
    headers,
  })
  const text = await res.text()
  let data: any
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    throw new Error('API 返回非 JSON 响应，请检查服务地址：' + API_BASE + path)
  }
  if (!res.ok) throw new Error(data.error?.message || 'API 请求失败：HTTP ' + res.status)
  if (!data.success) throw new Error(data.error?.message || 'API Error')
  return data.data as T
}

export const api = {
  createProject: (input: any) => apiFetch<Project>('/projects', { method: 'POST', body: JSON.stringify(input) }),
  getProject: (id: string) => apiFetch<any>('/projects/' + id),
  getProjectDashboard: (id: string) => apiFetch<DashboardDto>('/projects/' + id + '/dashboard'),
  getRiskSuggestions: (id: string) => apiFetch<RiskSuggestion[]>('/projects/' + id + '/risk-suggestions'),
  applyRiskSuggestion: (id: string, suggestionId: string) =>
    apiFetch<ApplyRiskSuggestionResult>('/projects/' + id + '/risk-suggestions/' + encodeURIComponent(suggestionId) + '/apply', { method: 'POST' }),
  listProjects: () => apiFetch<any[]>('/projects'),
  exportChaptersUrl: (id: string) => API_BASE + '/projects/' + id + '/export/chapters',
  updateProject: (id: string, input: any) => apiFetch<Project>('/projects/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  recoverWorkflowState: (id: string) => apiFetch<WorkflowRecovery>('/projects/' + id + '/recover-workflow-state', { method: 'POST' }),
  getConstraints: (id: string) => apiFetch<Constraint[]>('/projects/' + id + '/constraints'),
  addConstraint: (id: string, input: any) => apiFetch<any>('/projects/' + id + '/constraints', { method: 'POST', body: JSON.stringify(input) }),
  getLogs: (id: string) => apiFetch<any[]>('/projects/' + id + '/logs'),
  getLLMSettings: () => apiFetch<LLMSettingsDto>('/llm-settings'),
  saveLLMSettings: (input: UpdateLLMSettingsInput) => apiFetch<LLMSettingsDto>('/llm-settings', { method: 'PUT', body: JSON.stringify(input) }),
  testLLMSettings: (input?: UpdateLLMSettingsInput) => apiFetch<LLMSettingsTestResult>('/llm-settings/test', { method: 'POST', body: JSON.stringify(input || {}) }),
  getChapters: (id: string) => apiFetch<any[]>('/projects/' + id + '/chapters'),
  getChapterReviewState: (id: string, chapterNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/review-state'),
  reviewPolishedChapter: (id: string, chapterNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/review-polished', { method: 'POST' }),
  useOriginalFinal: (id: string, chapterNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/use-original-final', { method: 'POST' }),
  repolishHistorical: (id: string, chapterNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/repolish-historical', { method: 'POST' }),
  extendOutlines: (id: string, input?: { startChapterNo?: number; count?: number }) =>
    apiFetch<any[]>('/projects/' + id + '/outlines/extend', { method: 'POST', body: JSON.stringify(input || { count: 30 }) }),
  // V1.5 continuation APIs
  generateNextChapter: (id: string) => apiFetch<any>('/projects/' + id + '/chapters/next', { method: 'POST' }),
  batchGenerateChapters: (id: string, count: 1 | 3 | 5, autoAcceptPolished = true) =>
    apiFetch<any[]>('/projects/' + id + '/chapters/batch', { method: 'POST', body: JSON.stringify({ count, autoAcceptPolished }) }),
  retryPostProcess: (id: string, chapterNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/post-process', { method: 'POST' }),
  getSummaries: (id: string) => apiFetch<any[]>('/projects/' + id + '/summaries'),
  getSummary: (id: string, chapterNo: number) => apiFetch<any>('/projects/' + id + '/summaries/' + chapterNo),
  getEvents: (id: string, filters?: any) => {
    const params = new URLSearchParams()
    if (filters?.chapterNo) params.set('chapterNo', String(filters.chapterNo))
    if (filters?.eventType) params.set('eventType', filters.eventType)
    if (filters?.importance) params.set('importance', String(filters.importance))
    const qs = params.toString()
    return apiFetch<any[]>('/projects/' + id + '/events' + (qs ? '?' + qs : ''))
  },
  getCharacterStates: (id: string, characterName?: string) => {
    const qs = characterName ? '?characterName=' + encodeURIComponent(characterName) : ''
    return apiFetch<any[]>('/projects/' + id + '/character-states' + qs)
  },
  getForeshadowing: (id: string, status?: string) => {
    const qs = status ? '?status=' + status : ''
    return apiFetch<any[]>('/projects/' + id + '/foreshadowing' + qs)
  },
  // V2.0 APIs
  getTemporalState: (id: string) => apiFetch<TemporalState>('/projects/' + id + '/temporal-state'),
  rebuildTemporalState: (id: string) => apiFetch<TemporalState>('/projects/' + id + '/temporal-state/rebuild', { method: 'POST' }),
  getEventLogs: (id: string, filters?: any) => {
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
  createSnapshot: (id: string, input: any) => apiFetch<StateSnapshotEntry>('/projects/' + id + '/snapshots', { method: 'POST', body: JSON.stringify(input) }),
  getSnapshot: (id: string, snapshotId: string) => apiFetch<StateSnapshotEntry>('/projects/' + id + '/snapshots/' + snapshotId),
  getChapterVersions: (id: string, chapterNo: number) => apiFetch<ChapterVersionEntry[]>('/projects/' + id + '/chapters/' + chapterNo + '/versions'),
  restoreChapterVersion: (id: string, chapterNo: number, versionId: string) => apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/versions/' + versionId + '/restore', { method: 'POST' }),
  getLiveStateCache: (id: string) => apiFetch<any>('/projects/' + id + '/live-state-cache'),
  refreshLiveStateCache: (id: string) => apiFetch<any>('/projects/' + id + '/live-state-cache/refresh', { method: 'POST' }),
  // V2.5 knowledge and experience APIs
  seedV25Defaults: () => apiFetch<any>('/v25/seed', { method: 'POST' }),
  getKnowledge: (filters?: any) => {
    const params = new URLSearchParams()
    if (filters?.scope) params.set('scope', filters.scope)
    if (filters?.category) params.set('category', filters.category)
    const qs = params.toString()
    return apiFetch<any[]>('/knowledge' + (qs ? '?' + qs : ''))
  },
  createKnowledge: (input: any) => apiFetch<any>('/knowledge', { method: 'POST', body: JSON.stringify(input) }),
  updateKnowledge: (id: string, input: any) => apiFetch<any>('/knowledge/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteKnowledge: (id: string) => apiFetch<any>('/knowledge/' + id, { method: 'DELETE' }),
  getGenreRules: (filters?: any) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.ruleType) params.set('ruleType', filters.ruleType)
    const qs = params.toString()
    return apiFetch<any[]>('/genre-rules' + (qs ? '?' + qs : ''))
  },
  createGenreRule: (input: any) => apiFetch<any>('/genre-rules', { method: 'POST', body: JSON.stringify(input) }),
  updateGenreRule: (id: string, input: any) => apiFetch<any>('/genre-rules/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteGenreRule: (id: string) => apiFetch<any>('/genre-rules/' + id, { method: 'DELETE' }),
  getWritingTemplates: (filters?: any) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.templateType) params.set('templateType', filters.templateType)
    const qs = params.toString()
    return apiFetch<any[]>('/writing-templates' + (qs ? '?' + qs : ''))
  },
  createWritingTemplate: (input: any) => apiFetch<any>('/writing-templates', { method: 'POST', body: JSON.stringify(input) }),
  updateWritingTemplate: (id: string, input: any) => apiFetch<any>('/writing-templates/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteWritingTemplate: (id: string) => apiFetch<any>('/writing-templates/' + id, { method: 'DELETE' }),
  getStyleCorpus: (filters?: any) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.styleName) params.set('styleName', filters.styleName)
    const qs = params.toString()
    return apiFetch<any[]>('/style-corpus' + (qs ? '?' + qs : ''))
  },
  createStyleCorpus: (input: any) => apiFetch<any>('/style-corpus', { method: 'POST', body: JSON.stringify(input) }),
  updateStyleCorpus: (id: string, input: any) => apiFetch<any>('/style-corpus/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteStyleCorpus: (id: string) => apiFetch<any>('/style-corpus/' + id, { method: 'DELETE' }),
  getExperienceRules: (filters?: any) => {
    const params = new URLSearchParams()
    if (filters?.genre) params.set('genre', filters.genre)
    if (filters?.applyStage) params.set('applyStage', filters.applyStage)
    const qs = params.toString()
    return apiFetch<any[]>('/experience-rules' + (qs ? '?' + qs : ''))
  },
  createExperienceRule: (input: any) => apiFetch<any>('/experience-rules', { method: 'POST', body: JSON.stringify(input) }),
  updateExperienceRule: (id: string, input: any) => apiFetch<any>('/experience-rules/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteExperienceRule: (id: string) => apiFetch<any>('/experience-rules/' + id, { method: 'DELETE' }),
  evaluateChapterExperience: (id: string, chapterNo: number) =>
    apiFetch<ExperienceEvaluation>('/projects/' + id + '/chapters/' + chapterNo + '/experience-evaluate', { method: 'POST' }),
  getChapterExperienceEvaluation: (id: string, chapterNo: number) =>
    apiFetch<ExperienceEvaluation | null>('/projects/' + id + '/chapters/' + chapterNo + '/experience-evaluation'),
  getExperienceEvaluations: (id: string) => apiFetch<ExperienceEvaluation[]>('/projects/' + id + '/experience-evaluations'),
  getTensionCurve: (id: string) => apiFetch<TensionCurvePoint[]>('/projects/' + id + '/tension-curve'),
  createTensionCurvePoint: (id: string, chapterNo: number) =>
    apiFetch<TensionCurvePoint>('/projects/' + id + '/chapters/' + chapterNo + '/tension-curve', { method: 'POST' }),
  getTensionAnalysis: (id: string) => apiFetch<any>('/projects/' + id + '/tension-analysis'),
  getCreativeAnalysis: (id: string) => apiFetch<any>('/projects/' + id + '/creative-analysis'),
  generateCreativeAnalysis: (id: string) => apiFetch<any>('/projects/' + id + '/creative-analysis/generate', { method: 'POST' }),
  // V3.0 scene generation APIs
  planScenes: (id: string, chapterNo: number, forceRegenerate = false) =>
    apiFetch<ScenePlan[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/plan', { method: 'POST', body: JSON.stringify({ forceRegenerate }) }),
  getScenePlans: (id: string, chapterNo: number) => apiFetch<ScenePlan[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/plans'),
  generateScene: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<SceneDraft>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo + '/generate', { method: 'POST' }),
  getSceneDrafts: (id: string, chapterNo: number) => apiFetch<SceneDraft[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/drafts'),
  getSceneDetail: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo),
  validateScene: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo + '/validate', { method: 'POST' }),
  repairScene: (id: string, chapterNo: number, sceneNo: number) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/' + sceneNo + '/repair', { method: 'POST' }),
  generateSceneLoop: (id: string, chapterNo: number, options?: any) =>
    apiFetch<any>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/generate-loop', { method: 'POST', body: JSON.stringify(options || { forceReplan: true, autoCompose: true }) }),
  getSceneLoopRuns: (id: string, chapterNo: number) => apiFetch<SceneLoopRun[]>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/loop-runs'),
  composeScenes: (id: string, chapterNo: number) =>
    apiFetch<ChapterComposition>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/compose', { method: 'POST' }),
  getSceneComposition: (id: string, chapterNo: number) =>
    apiFetch<ChapterComposition | null>('/projects/' + id + '/chapters/' + chapterNo + '/scenes/composition'),
}
