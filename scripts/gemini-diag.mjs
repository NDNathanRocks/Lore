// Diagnose Gemini access for a key: lists usable models and tries a tiny JSON call on each candidate.
// Usage: node scripts/gemini-diag.mjs   (reads GEMINI_API_KEY from .env.local or the environment)
// The key is never printed.
import { readFileSync, existsSync } from 'node:fs'

let key = process.env.GEMINI_API_KEY
if (!key && existsSync('.env.local')) {
  const m = readFileSync('.env.local', 'utf8').match(/^GEMINI_API_KEY=(.*)$/m)
  key = m?.[1]?.trim().replace(/^["']|["']$/g, '')
}
if (!key) {
  console.error('No GEMINI_API_KEY found in .env.local or the environment.')
  process.exit(1)
}

const BASE = 'https://generativelanguage.googleapis.com/v1beta'
const h = { 'content-type': 'application/json', 'x-goog-api-key': key }

const list = await fetch(`${BASE}/models?pageSize=200`, { headers: h })
console.log('list models:', list.status)
const models = list.ok
  ? (await list.json()).models
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
  : []
console.log('generateContent models:', models.filter((n) => /gemini/.test(n)).join(', '))

const schema = { type: 'object', properties: { ok: { type: 'boolean' }, hello: { type: 'string' } }, required: ['ok', 'hello'] }
const candidates = [...new Set([...(process.argv.slice(2)), 'gemini-flash-latest', 'gemini-flash-lite-latest', ...models.filter((n) => /flash|hydrogen/.test(n) && !/image|tts|audio|live|embedding/.test(n))])]
await Promise.all(candidates.map(async (m) => {
  const t = Date.now()
  let r
  try { r = await fetch(`${BASE}/models/${m}:generateContent`, {
    signal: AbortSignal.timeout(Number(process.env.DIAG_TIMEOUT ?? 40000)),
    method: 'POST',
    headers: h,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: 'Reply with JSON {"ok": true, "hello": "<3-word greeting>"}' }] },
      contents: [{ role: 'user', parts: [{ text: 'ping' }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: 2048 },
    }),
  }) } catch (e) { console.log(`ERR  ${m.padEnd(34)} ${String(Date.now() - t).padStart(6)}ms  ${e.name}`); return }
  const body = await r.text()
  let detail = ''
  try {
    const j = JSON.parse(body)
    detail = j.error ? `${j.error.status}: ${j.error.message.slice(0, 140)}` : (j.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text).join('').slice(0, 80)
  } catch {
    detail = body.slice(0, 120)
  }
  console.log(`${String(r.status).padEnd(4)} ${m.padEnd(34)} ${String(Date.now() - t).padStart(6)}ms  ${detail.replace(/\s+/g, ' ')}`)
}))
