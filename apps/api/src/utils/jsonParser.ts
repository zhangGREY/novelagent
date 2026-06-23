import { logger } from './logger'

function tryFixJsonString(text: string): string {
  // Fix numeric fields with trailing parenthetical annotations (Chinese or English)
  // e.g., "score": 80（说明） => "score": 80
  let fixed = text.replace(/:\s*(\d+)\s*([（(])/g, (match, num, openParen) => {
    const closeParen = openParen === '（' ? '）' : ')'
    let depth = 1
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
  // Pre-strip: remove markdown code fences (```json ... ``` or ``` ... ```)
  // Handle various LLM output formats:
  //   ```json\n{...}\n```
  //   ```\n{...}\n```
  //   ```json{...}```
  //   with possible whitespace variations
  let cleaned = rawText.trim()
  const codeBlockMatch = cleaned.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?\s*```$/m)
    || cleaned.match(/^```(?:json)?\s*([\s\S]*?)```$/m)
  if (codeBlockMatch) {
    cleaned = codeBlockMatch[1].trim()
  }

  try {
    const parsed = JSON.parse(cleaned)
    return { parsed, success: true }
  } catch (firstError) {
    logger.warn('JSON parse failed, attempting fix', { error: String(firstError) })

    const braceMatch = cleaned.match(/\{[\s\S]*\}/)
    if (braceMatch) {
      const content = tryFixJsonString(braceMatch[0])
      try { return { parsed: JSON.parse(content), success: true } } catch {}
    }

    let fixed = tryFixJsonString(cleaned).replace(/,\s*([}\]])/g, '$1')
    try { return { parsed: JSON.parse(fixed), success: true } } catch {}

    try {
      const startIdx = cleaned.indexOf('{')
      if (startIdx >= 0) {
        let depth = 0
        let endIdx = cleaned.length - 1
        for (let i = startIdx; i < cleaned.length; i++) {
          if (cleaned[i] === '{') depth++
          else if (cleaned[i] === '}') {
            depth--
            if (depth === 0) { endIdx = i; break }
          }
        }
        const extracted = tryFixJsonString(cleaned.substring(startIdx, endIdx + 1))
        return { parsed: JSON.parse(extracted), success: true }
      }
    } catch {}

    // Try to extract chapter content from plain text (when LLM ignores JSON format)
    const chapterTitleMatch = rawText.match(/(?:##\s*)?(?:第\d+章[^\n]*)/)
    if (chapterTitleMatch) {
      const titleLine = chapterTitleMatch[0].replace(/^##\s*/, '').trim()
      const titleEndIdx = rawText.indexOf(titleLine) + titleLine.length
      const bodyText = rawText.substring(titleEndIdx).replace(/^\n+/, '').trim()
      if (bodyText.length > 200) {
        const chapterNoMatch = titleLine.match(/第(\d+)章/)
        const chapterNo = chapterNoMatch ? parseInt(chapterNoMatch[1]) : 0
        logger.info('Extracted chapter from plain text output', { title: titleLine, bodyLength: bodyText.length })
        return {
          parsed: {
            chapterNo,
            title: titleLine,
            content: bodyText,
            wordCount: bodyText.length
          },
          success: true
        }
      }
    }

    logger.error('JSON fix failed', { error: String(firstError) })
    return { parsed: null, success: false, error: String(firstError) }
  }
}
