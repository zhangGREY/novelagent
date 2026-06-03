const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  const data = await res.json()
  if (!data.success) throw new Error(data.error?.message || 'API Error')
  return data.data as T
}

export const api = {
  createProject: (input: any) => apiFetch('/projects', { method: 'POST', body: JSON.stringify(input) }),
  getProject: (id: string) => apiFetch(`/projects/${id}`),
  listProjects: () => apiFetch('/projects'),
  updateProject: (id: string, input: any) => apiFetch(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  getConstraints: (id: string) => apiFetch(`/projects/${id}/constraints`),
  addConstraint: (id: string, input: any) => apiFetch(`/projects/${id}/constraints`, { method: 'POST', body: JSON.stringify(input) }),
  getLogs: (id: string) => apiFetch(`/projects/${id}/logs`),
}