import { z } from 'zod'

/** Pull a JSON value out of model text: handles code fences, leading prose, trailing junk. */
export function extractJSON(text: string): unknown {
  const t = text.trim()
  try {
    return JSON.parse(t)
  } catch {
    /* fall through */
  }
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) {
    try {
      return JSON.parse(fence[1])
    } catch {
      /* fall through */
    }
  }
  // Find the first balanced {...} block.
  const start = t.indexOf('{')
  if (start >= 0) {
    let depth = 0
    let inStr = false
    let esc = false
    for (let i = start; i < t.length; i++) {
      const ch = t[i]
      if (inStr) {
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inStr = false
        continue
      }
      if (ch === '"') inStr = true
      else if (ch === '{') depth++
      else if (ch === '}') {
        depth--
        if (depth === 0) {
          const candidate = t.slice(start, i + 1)
          try {
            return JSON.parse(candidate)
          } catch {
            // try removing trailing commas
            return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1'))
          }
        }
      }
    }
  }
  throw new SyntaxError('No JSON object found in model output')
}

/** JSON schema for a zod schema, cleaned up for provider structured-output APIs. */
export function jsonSchemaFor(schema: z.ZodType): Record<string, unknown> {
  const raw = z.toJSONSchema(schema) as Record<string, unknown>
  const scrub = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(scrub)
    if (node && typeof node === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(node)) {
        if (k === '$schema' || k === 'default') continue
        out[k] = scrub(v)
      }
      return out
    }
    return node
  }
  return scrub(raw) as Record<string, unknown>
}
