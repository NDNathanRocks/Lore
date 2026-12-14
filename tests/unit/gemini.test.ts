import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { AIError, callJSON, GEMINI_CHAIN, setRawCaller } from '../../src/lib/ai/providers'

const schema = z.object({ ok: z.boolean() })
const req = { system: 's', turns: [{ role: 'user' as const, text: 'hi' }], schema }
const ai = { provider: 'gemini' as const, geminiKey: 'k', geminiModel: 'auto' }

const ok = (text = '{"ok":true}') =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 })
const err = (status: number) => new Response(JSON.stringify({ error: { message: 'x' } }), { status })
const modelOf = (url: string) => url.match(/models\/([^:]+):generateContent/)?.[1]

let store: Map<string, string>
let calls: string[]

function mockFetch(handler: (model: string) => Response | Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const m = modelOf(url)!
      calls.push(m)
      return handler(m)
    }),
  )
}

beforeEach(() => {
  setRawCaller(null)
  store = new Map()
  calls = []
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('Gemini model choice', () => {
  it('starts with a fast free Flash-Lite model, not the newest Flash', async () => {
    mockFetch(() => ok())
    await callJSON(ai, req)
    expect(calls[0]).toBe(GEMINI_CHAIN[0])
    expect(GEMINI_CHAIN[0]).toMatch(/flash-lite/)
  })

  it('moves to the next model when one is overloaded (503) or rate limited (429)', async () => {
    mockFetch((m) => (m === GEMINI_CHAIN[0] ? err(503) : m === GEMINI_CHAIN[1] ? err(429) : ok()))
    expect(await callJSON(ai, req)).toEqual({ ok: true })
    expect(calls.slice(0, 3)).toEqual(GEMINI_CHAIN.slice(0, 3))
  })

  it('skips models that are gone (404)', async () => {
    mockFetch((m) => (m === GEMINI_CHAIN[0] ? err(404) : ok()))
    expect(await callJSON(ai, req)).toEqual({ ok: true })
  })

  it('remembers the model that worked and tries it first next time', async () => {
    mockFetch((m) => (m === GEMINI_CHAIN[0] ? err(503) : ok()))
    await callJSON(ai, req)
    calls = []
    mockFetch(() => ok())
    await callJSON(ai, req)
    expect(calls[0]).toBe(GEMINI_CHAIN[1])
  })

  it('ignores a model cached by the old auto-picker', async () => {
    store.set('lore.gemini.model', 'gemini-3.8-flash')
    mockFetch(() => ok())
    await callJSON(ai, req)
    expect(calls[0]).toBe(GEMINI_CHAIN[0])
  })

  it('stops at once on a bad key', async () => {
    mockFetch(() => err(403))
    await expect(callJSON(ai, req)).rejects.toMatchObject({ kind: 'auth' })
    expect(calls).toHaveLength(1)
  })

  it('says every model is busy when all of them fail', async () => {
    mockFetch(() => err(503))
    const e = (await callJSON(ai, req).catch((x) => x)) as AIError
    expect(e.kind).toBe('server')
    expect(e.message).toMatch(/busy/i)
    expect(calls).toEqual(GEMINI_CHAIN)
  })

  it('uses a model chosen in Settings first, then falls back', async () => {
    mockFetch((m) => (m === 'gemini-3.6-flash' ? err(503) : ok()))
    await callJSON({ ...ai, geminiModel: 'gemini-3.6-flash' }, req)
    expect(calls[0]).toBe('gemini-3.6-flash')
    expect(calls[1]).toBe(GEMINI_CHAIN[0])
  })
})
