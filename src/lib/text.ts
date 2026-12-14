export const firstSentenceOf = (t = '') =>
  (t
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .find(Boolean) ?? '')

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function timeAgo(ts: number, now = Date.now()): string {
  const s = Math.round((now - ts) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function formatWhen(when?: string) {
  if (!when) return ''
  const [y, m] = when.split('-')
  if (!m) return y
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
}

export function timeUntil(ts: number, now = Date.now()): string {
  const m = Math.round((ts - now) / 60_000)
  if (m <= 0) return 'now'
  if (m < 60) return `in ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `in ${h}h`
  const d = Math.round(h / 24)
  return d === 1 ? 'tomorrow' : `in ${d} days`
}
