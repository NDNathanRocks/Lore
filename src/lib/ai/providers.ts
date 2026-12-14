// Provider adapters. All of them take the same request and return raw text,
// which callJSON() parses and validates. Keys stay on the device and go straight to the provider.
import type { z } from 'zod'
import type { AISettings } from '../types'
import { extractJSON, jsonSchemaFor } from './json'
import { hasKey } from './keys'
export { hasKey }

export interface Turn {
  role: 'user' | 'assistant'
  text: string
}

export interface AIRequest {
  system: string
  turns: Turn[]
  schema: z.ZodType
  /** Higher for creative writing, low for extraction */
  temperature?: number
  maxTokens?: number
}

export type AIErrorKind = 'nokey' | 'auth' | 'rate' | 'network' | 'invalid' | 'server'

export class AIError extends Error {
  kind: AIErrorKind
  constructor(kind: AIErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

export const DEFAULT_MODELS = {
  gemini: 'auto',
  anthropic: 'claude-opus-5-5',
  openai: 'llama-3.3-70b-versatile',
}

export const DEFAULT_OPENAI_BASE = 'https://api.groq.com/openai/v1'


const statusKind = (status: number): AIErrorKind =>
  status === 401 || status === 403 ? 'auth' : status === 429 ? 'rate' : status >= 500 ? 'server' : 'invalid'

async function safeFetch(url: string, init: RequestInit, timeoutMs = 45_000): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: ctrl.signal })
  } catch (e) {
    throw new AIError('network', (e as Error).name === 'AbortError' ? 'The AI took too long to answer.' : 'Could not reach the AI service.')
  } finally {
    clearTimeout(t)
  }
}

/* -------------------------------- Gemini -------------------------------- */

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta'

/**
 * Free-tier models to try, in order. Tested against a real free key (Dec 2026): the full Flash models
 * (3.6/3.7/3.8, flash-latest, 4-hydrogen) were usually "high demand" (503) or took 30s+, while the
 * Flash-Lite models answered in about a second. Lite first; full Flash only as a last resort.
 */
export const GEMINI_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-3.6-flash',
  'gemini-flash-latest',
]
const LAST_GOOD_KEY = 'lore.gemini.lastGood'

const store = {
  get: (k: string) => {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null
    } catch {
      return null
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v)
    } catch {
      /* private mode */
    }
  },
}

/** Forget which model worked last (after a key change, or a wipe). */
export function resetGeminiModel() {
  try {
    localStorage.removeItem(LAST_GOOD_KEY)
    localStorage.removeItem('lore.gemini.model') // left over from the old auto-picker
  } catch {
    /* ignore */
  }
}

/** The order to try models in: the one chosen in Settings, then the one that worked last, then the chain. */
export function geminiOrder(configured?: string): string[] {
  const chosen = configured && configured !== 'auto' ? [configured] : []
  const last = store.get(LAST_GOOD_KEY)
  return [...new Set([...chosen, ...(last ? [last] : []), ...GEMINI_CHAIN])]
}

async function callGemini(ai: AISettings, req: AIRequest): Promise<string> {
  const key = ai.geminiKey
  if (!key) throw new AIError('nokey', 'Add a Gemini key in Settings.')
  const body = (withSchema: boolean) => ({
    systemInstruction: { parts: [{ text: req.system }] },
    contents: req.turns.map((t) => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.text }] })),
    generationConfig: {
      temperature: req.temperature ?? 0.6,
      // Some models think before answering; leave room so the JSON isn't cut off.
      maxOutputTokens: Math.max(8192, (req.maxTokens ?? 4096) * 2),
      responseMimeType: 'application/json',
      ...(withSchema ? { responseJsonSchema: jsonSchemaFor(req.schema) } : {}),
    },
  })
  const send = (model: string, withSchema: boolean, timeoutMs: number) =>
    safeFetch(
      `${GEMINI}/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body(withSchema)),
      },
      timeoutMs,
    )

  const order = geminiOrder(ai.geminiModel)
  let lastKind: AIErrorKind = 'server'
  let lastDetail = ''
  for (let i = 0; i < order.length; i++) {
    const model = order[i]
    // A busy model usually says so at once; a slow one shouldn't hold up the whole chain.
    const timeoutMs = i === order.length - 1 ? 45_000 : 20_000
    let res: Response
    try {
      res = await send(model, true, timeoutMs)
      if (res.status === 400) {
        const msg = await res.clone().text().catch(() => '')
        if (/API key/i.test(msg)) throw new AIError('auth', 'That Gemini key was not accepted. Check it in Settings.')
        res = await send(model, false, timeoutMs) // some models reject the schema field
      }
    } catch (e) {
      if (e instanceof AIError && e.kind === 'auth') throw e
      lastKind = 'network'
      lastDetail = (e as Error).message
      continue
    }
    if (res.status === 401 || res.status === 403) throw new AIError('auth', 'That Gemini key was not accepted. Check it in Settings.')
    if (!res.ok) {
      // 404: model retired; 429: this model's free quota is used up; 5xx: overloaded. Try the next one.
      lastKind = statusKind(res.status)
      lastDetail = `${model} ${res.status}`
      continue
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]
      promptFeedback?: { blockReason?: string }
    }
    if (data.promptFeedback?.blockReason) throw new AIError('invalid', 'Gemini declined to answer that.')
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('')
    if (!text) {
      lastKind = 'invalid'
      lastDetail = `${model} returned nothing`
      continue
    }
    store.set(LAST_GOOD_KEY, model)
    return text
  }
  throw new AIError(
    lastKind === 'rate' ? 'rate' : lastKind === 'network' ? 'network' : 'server',
    lastKind === 'rate'
      ? "Gemini's free limit is used up for now. It resets within a minute (or at midnight Pacific)."
      : lastKind === 'network'
        ? 'Could not reach Gemini. Check your connection.'
        : `Every free Gemini model is busy right now (last: ${lastDetail}). Try again in a minute.`,
  )
}

/* ------------------------------- Anthropic ------------------------------ */

async function callAnthropic(ai: AISettings, req: AIRequest): Promise<string> {
  if (!ai.anthropicKey) throw new AIError('nokey', 'Add a Claude API key in Settings.')
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey: ai.anthropicKey, dangerouslyAllowBrowser: true, maxRetries: 1 })
  try {
    const res = await client.messages.create({
      model: ai.anthropicModel || DEFAULT_MODELS.anthropic,
      max_tokens: req.maxTokens ?? 8000,
      system: req.system,
      messages: req.turns.map((t) => ({ role: t.role, content: t.text })),
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: jsonSchemaFor(req.schema) },
      },
    } as Parameters<typeof client.messages.create>[0] & { stream?: false })
    if (res.stop_reason === 'refusal') throw new AIError('invalid', 'Claude declined to answer that.')
    return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
  } catch (e) {
    if (e instanceof AIError) throw e
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      throw new AIError('auth', 'That Claude key was not accepted.')
    if (e instanceof Anthropic.RateLimitError) throw new AIError('rate', 'Claude rate limit reached. Try again in a minute.')
    if (e instanceof Anthropic.APIConnectionError) throw new AIError('network', 'Could not reach Claude.')
    if (e instanceof Anthropic.APIError) throw new AIError(statusKind(e.status ?? 500), e.message)
    throw new AIError('server', (e as Error).message)
  }
}

/* --------------------------- OpenAI-compatible -------------------------- */

async function callOpenAI(ai: AISettings, req: AIRequest): Promise<string> {
  if (!ai.openaiKey) throw new AIError('nokey', 'Add an API key in Settings.')
  const base = (ai.openaiBase || DEFAULT_OPENAI_BASE).replace(/\/$/, '')
  const schemaHint = `\n\nRespond with a single JSON object matching this JSON schema:\n${JSON.stringify(jsonSchemaFor(req.schema))}`
  const res = await safeFetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${ai.openaiKey}` },
    body: JSON.stringify({
      model: ai.openaiModel || DEFAULT_MODELS.openai,
      temperature: req.temperature ?? 0.6,
      max_tokens: req.maxTokens ?? 4096,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: req.system + schemaHint },
        ...req.turns.map((t) => ({ role: t.role, content: t.text })),
      ],
    }),
  })
  if (!res.ok) {
    const msg = await res.text().catch(() => '')
    throw new AIError(statusKind(res.status), `AI error ${res.status}${msg ? `: ${msg.slice(0, 160)}` : ''}`)
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  const text = data.choices?.[0]?.message?.content
  if (!text) throw new AIError('invalid', 'The AI returned an empty answer.')
  return text
}

/* ------------------------------ Entry point ----------------------------- */

export type RawCaller = (ai: AISettings, req: AIRequest) => Promise<string>

const CALLERS: Record<string, RawCaller> = {
  gemini: callGemini,
  anthropic: callAnthropic,
  openai: callOpenAI,
}

/** Test hook: replace the network caller (used by e2e tests and the demo mode). */
let override: RawCaller | null = null
export const setRawCaller = (fn: RawCaller | null) => {
  override = fn
}

export async function callJSON<T>(ai: AISettings, req: AIRequest & { schema: z.ZodType<T> }): Promise<T> {
  if (!override && (ai.provider === 'offline' || !hasKey(ai))) throw new AIError('nokey', 'AI is off.')
  const call = override ?? CALLERS[ai.provider]
  let turns = req.turns
  let lastErr: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await call(ai, { ...req, turns })
    try {
      const parsed = req.schema.safeParse(extractJSON(text))
      if (parsed.success) return parsed.data
      lastErr = parsed.error
      turns = [
        ...req.turns,
        { role: 'assistant', text: text.slice(0, 4000) },
        {
          role: 'user',
          text: `That JSON did not match the schema: ${parsed.error.issues
            .slice(0, 5)
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; ')}. Reply with corrected JSON only.`,
        },
      ]
    } catch (e) {
      lastErr = e
      turns = [...req.turns, { role: 'assistant', text: text.slice(0, 4000) }, { role: 'user', text: 'Reply with valid JSON only, no prose.' }]
    }
  }
  throw new AIError('invalid', `The AI answer could not be read (${(lastErr as Error)?.message?.slice(0, 120) ?? 'invalid JSON'}).`)
}

/** Lightweight check used by the Settings screen. */
export async function testConnection(ai: AISettings): Promise<string> {
  const { z } = await import('zod')
  const out = await callJSON(ai, {
    system: 'You are a connectivity check. Reply with JSON {"ok": true, "hello": "<a 3-word friendly greeting>"}.',
    turns: [{ role: 'user', text: 'ping' }],
    schema: z.object({ ok: z.boolean(), hello: z.string() }),
    maxTokens: 200,
  })
  return out.hello
}
