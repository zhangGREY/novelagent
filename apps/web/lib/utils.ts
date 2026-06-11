import { STATUS_ACTION_LABELS } from '@novel-agent/shared'

export function formatDate(value?: string): string {
  if (!value) return '未记录'
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

export function statusLabel(status?: string): string {
  return status ? STATUS_ACTION_LABELS[status] || status : '未生成'
}

export function parseJson(raw: unknown): unknown {
  if (!raw) return null
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch {
    return null
  }
}

export function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : [] } catch { return [] }
  }
  return []
}

export function readText(value: unknown, fallback = '未填写'): string {
  if (typeof value !== 'string') return fallback
  const text = value.trim()
  if (!text || /^\?+$/.test(text)) return fallback
  return text
}

export function getErrorMessage(e: unknown, fallback = '操作失败'): string {
  if (e instanceof Error) return e.message
  return fallback
}