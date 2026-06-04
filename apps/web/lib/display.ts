export function isPlaceholderText(value: unknown): boolean {
  if (typeof value !== "string") return false
  const text = value.trim()
  if (!text) return true
  return /^\?+$/.test(text)
}

export function cleanText(value: unknown, fallback = "未填写"): string {
  if (typeof value !== "string") return fallback
  const text = value.trim()
  if (isPlaceholderText(text)) return fallback
  return text
}

export function cleanOptionalText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const text = value.trim()
  if (isPlaceholderText(text)) return undefined
  return text
}

export function formatStage(stage: string, labels: Record<string, string>): string {
  return labels[stage] || stage
}
