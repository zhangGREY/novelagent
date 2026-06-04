import type { Project, Constraint, ChapterSummary, StoryEvent, CharacterState, ForeshadowingItem, TemporalState, EventLogEntry, StateSnapshotEntry, ChapterVersionEntry, MemoryPipelineResult, LLMSettingsDto, LLMSettingsTestResult, UpdateLLMSettingsInput } from "./types"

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
  listProjects: () => apiFetch<any[]>('/projects'),
  updateProject: (id: string, input: any) => apiFetch<Project>('/projects/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  getConstraints: (id: string) => apiFetch<Constraint[]>('/projects/' + id + '/constraints'),
  addConstraint: (id: string, input: any) => apiFetch<any>('/projects/' + id + '/constraints', { method: 'POST', body: JSON.stringify(input) }),
  getLogs: (id: string) => apiFetch<any[]>('/projects/' + id + '/logs'),
  getLLMSettings: () => apiFetch<LLMSettingsDto>('/llm-settings'),
  saveLLMSettings: (input: UpdateLLMSettingsInput) => apiFetch<LLMSettingsDto>('/llm-settings', { method: 'PUT', body: JSON.stringify(input) }),
  testLLMSettings: (input?: UpdateLLMSettingsInput) => apiFetch<LLMSettingsTestResult>('/llm-settings/test', { method: 'POST', body: JSON.stringify(input || {}) }),
  getChapters: (id: string) => apiFetch<any[]>('/projects/' + id + '/chapters'),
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
}
