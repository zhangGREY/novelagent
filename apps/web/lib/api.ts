const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(API_BASE + path, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  const data = await res.json()
  if (!data.success) throw new Error(data.error?.message || 'API Error')
  return data.data as T
}

export const api = {
  createProject: (input: any) => apiFetch('/projects', { method: 'POST', body: JSON.stringify(input) }),
  getProject: (id: string) => apiFetch('/projects/' + id),
  listProjects: () => apiFetch('/projects'),
  updateProject: (id: string, input: any) => apiFetch('/projects/' + id, { method: 'PATCH', body: JSON.stringify(input) }),
  getConstraints: (id: string) => apiFetch('/projects/' + id + '/constraints'),
  addConstraint: (id: string, input: any) => apiFetch('/projects/' + id + '/constraints', { method: 'POST', body: JSON.stringify(input) }),
  getLogs: (id: string) => apiFetch('/projects/' + id + '/logs'),
  // V1.5 continuation APIs
  generateNextChapter: (id: string) => apiFetch('/projects/' + id + '/chapters/next', { method: 'POST' }),
  batchGenerateChapters: (id: string, count: 1 | 3 | 5, autoAcceptPolished = true) =>
    apiFetch('/projects/' + id + '/chapters/batch', { method: 'POST', body: JSON.stringify({ count, autoAcceptPolished }) }),
  retryPostProcess: (id: string, chapterNo: number) =>
    apiFetch('/projects/' + id + '/chapters/' + chapterNo + '/post-process', { method: 'POST' }),
  getSummaries: (id: string) => apiFetch('/projects/' + id + '/summaries'),
  getSummary: (id: string, chapterNo: number) => apiFetch('/projects/' + id + '/summaries/' + chapterNo),
  getEvents: (id: string, filters?: any) => {
    const params = new URLSearchParams()
    if (filters?.chapterNo) params.set('chapterNo', String(filters.chapterNo))
    if (filters?.eventType) params.set('eventType', filters.eventType)
    if (filters?.importance) params.set('importance', String(filters.importance))
    const qs = params.toString()
    return apiFetch('/projects/' + id + '/events' + (qs ? '?' + qs : ''))
  },
  getCharacterStates: (id: string, characterName?: string) => {
    const qs = characterName ? '?characterName=' + encodeURIComponent(characterName) : ''
    return apiFetch('/projects/' + id + '/character-states' + qs)
  },
  getForeshadowing: (id: string, status?: string) => {
    const qs = status ? '?status=' + status : ''
    return apiFetch('/projects/' + id + '/foreshadowing' + qs)
  },
}
