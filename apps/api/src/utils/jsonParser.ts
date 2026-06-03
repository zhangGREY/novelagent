import { logger } from './logger'

export function parseAndFixJson(rawText: string): { parsed: unknown | null; success: boolean; error?: string } {
  try {
    const parsed = JSON.parse(rawText)
    return { parsed, success: true }
  } catch (firstError) {
    logger.warn(`JSON parse failed, attempting fix`, { error: String(firstError) })

    const codeBlockMatch = rawText.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/)
    if (codeBlockMatch) {
      try { return { parsed: JSON.parse(codeBlockMatch[1]), success: true } } catch {}
    }

    const braceMatch = rawText.match(/\{[\s\S]*\}/)
    if (braceMatch) {
      try { return { parsed: JSON.parse(braceMatch[0]), success: true } } catch {}
    }

    let fixed = rawText.replace(/,\s*([}\]])/g, '$1')
    try { return { parsed: JSON.parse(fixed), success: true } } catch {}

    logger.error(`JSON fix failed`, { error: String(firstError) })
    return { parsed: null, success: false, error: String(firstError) }
  }
}