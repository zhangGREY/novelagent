import { logger } from './logger'

function tryFixJsonString(text: string): string {
  // Fix numeric fields with trailing parenthetical annotations (Chinese or English)
  // e.g., "field": 1（注释） => "field": 1
  // Handle nested quotes in annotations by matching balanced parens
  let fixed = text.replace(/:\s*(\d+)\s*([（(])/g, (match, num, openParen) => {
    const closeParen = openParen === '（' ? '）' : ')'
    // Find the matching close paren
    let depth = 1
    let idx = match.length
    const fullText = text.substring(text.indexOf(match))
    let startPos = fullText.indexOf(openParen, String(':' + num).length) + 1
    for (let i = startPos; i < fullText.length && depth > 0; i++) {
      if (fullText[i] === openParen) depth++
      else if (fullText[i] === closeParen) depth--
    }
    return ': ' + num
  })
  return fixed
}

export function parseAndFixJson(rawText: string): { parsed: unknown | null; success: boolean; error?: string } {
  try {
    const parsed = JSON.parse(rawText)
    return { parsed, success: true }
  } catch (firstError) {
    logger.warn(`JSON parse failed, attempting fix`, { error: String(firstError) })

    // Try extracting from markdown code block (greedy match)
    const codeBlockMatch = rawText.match(/```(?:json)?\s*\n([\s\S]*)\n\s*```/)
    if (codeBlockMatch) {
      const content = tryFixJsonString(codeBlockMatch[1].trim())
      try { return { parsed: JSON.parse(content), success: true } } catch {}
    }

    // Try finding JSON object via brace matching
    const braceMatch = rawText.match(/\{[\s\S]*\}/)
    if (braceMatch) {
      const content = tryFixJsonString(braceMatch[0])
      try { return { parsed: JSON.parse(content), success: true } } catch {}
    }

    // Try fixing trailing commas
    let fixed = tryFixJsonString(rawText).replace(/,\s*([}\]])/g, '$1')
    try { return { parsed: JSON.parse(fixed), success: true } } catch {}

    // Last resort: extract JSON by balanced brace depth
    try {
      const startIdx = rawText.indexOf('{')
      if (startIdx >= 0) {
        let depth = 0
        let endIdx = rawText.length - 1
        for (let i = startIdx; i < rawText.length; i++) {
          if (rawText[i] === '{') depth++
          else if (rawText[i] === '}') {
            depth--
            if (depth === 0) { endIdx = i; break }
          }
        }
        const extracted = tryFixJsonString(rawText.substring(startIdx, endIdx + 1))
        return { parsed: JSON.parse(extracted), success: true }
      }
    } catch {}

    logger.error(`JSON fix failed`, { error: String(firstError) })
    return { parsed: null, success: false, error: String(firstError) }
  }
}