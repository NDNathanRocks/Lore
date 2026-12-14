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
const MODEL_CACHE_KEY = 'lore.gemini.model'

/** Pick the newest stable Flash model the key can use. Cached per device. */
export async function resolveGeminiModel(key: string, configured?: string): Promise<string> {
  if (configured && configured !== 'auto') return configured
  const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(MODEL_CACHE_KEY) : null
  if (cached) return cached
  let pick = 'gemini-flash-latest'
  try {
    const res = await safeFetch(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } }, 15_000)
    if (res.ok) {
      const data = (await res.json()) as {
        models?: { name: string; supportedGenerationMethods?: string[] }[]
      }
      const names = (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => m.name.replace(/^models\//, ''))
        .filter((n) => /flash/i.test(n) && !/(lite|image|tts|audio|live|thinking|exp|preview|embedding|8b)/i.test(n))
      const version = (n: string) => Number((n.match(/gemini-(\d+(?:\.\d+)?)/) ?? [])[1] ?? 0)
      names.sort((a, b) => version(b) - version(a) || a.length - b.length)
      if (names[0]) pick = names[0]
    } else if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new AIError('auth', 'That Gemini key was not accepted.')
    }
  } catch (e) {
    if (e instanceof AIError && e.kind === 'auth') throw e
  }
  try {
    localStorage.setItem(MODEL_CACHE_KEY, pick)
  } catch {
    /* ignore */
  }
  return pick
}

async function callGemini(ai: AISettings, req: AIRequest): Promise<string> {
  const key = ai.geminiKey
  if (!key) throw new AIError('nokey', 'Add a Gemini key in Settings.')
  const model = await resolveGeminiModel(key, ai.geminiModel)
  const body = (withSchema: boolean) => ({
    systemInstruction: { parts: [{ text: req.system }] },
    contents: req.turns.map((t) => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.text }] })),
    generationConfig: {
      temperature: req.temperature ?? 0.6,
      // Newer Flash models think before answering; leave room so the JSON isn't cut off.
      maxOutputTokens: Math.max(8192, (req.maxTokens ?? 4096) * 2),
      responseMimeType: 'application/json',
      ...(withSchema ? { responseJsonSchema: jsonSchemaFor(req.schema) } : {}),
    },
  })
  const send = (withSchema: boolean, m = model) =>
    safeFetch(`${GEMINI}/models/${m}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body(withSchema)),
    })
  let res = await send(true)
  if (res.status === 400) res = await send(false) // older models may reject the schema field
  // Free tier: Flash allows only a few requests a minute. Flash-Lite has a higher limit, so try it once.
  if (res.status === 429 && (!ai.geminiModel || ai.geminiModel === 'auto') && !/lite/.test(model)) {
    const lite = await send(true, 'gemini-flash-lite-latest')
    if (lite.ok) res = lite
  }
  if (res.status === 404) {
    localStorage.removeItem(MODEL_CACHE_KEY)
    throw new AIError('invalid', `Gemini model "${model}" was not found. Try again, or set a model in Settings.`)
  }
  if (!res.ok) {
    const msg = await res.text().catch(() => '')
    const kind = statusKind(res.status)
    throw new AIError(
      kind,
      kind === 'rate'
        ? "Gemini's free limit is used up for the moment. It resets within a minute (or daily)."
        : kind === 'auth' || (res.status === 400 && /API key/i.test(msg))
          ? 'That Gemini key was not accepted. Check it in Settings.'
          : kind === 'server'
            ? 'Gemini is busy right now.'
            : `Gemini error ${res.status}${msg ? `: ${msg.slice(0, 160)}` : ''}`,
    )
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]
    promptFeedback?: { blockReason?: string }
  }
  const parts = data.candidates?.[0]?.content?.parts ?? []
  const text = parts
    .filter((p) => !p.thought)
    .map((p) => p.text ?? '')
    .join('')
  if (!text) throw new AIError('invalid', data.promptFeedback?.blockReason ? 'Gemini declined to answer that.' : 'Gemini returned an empty answer.')
  return text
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
