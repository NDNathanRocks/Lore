// Lore's sound palette, synthesised with Web Audio: no files to download, nothing to pay for.
// The voice is a soft music box (sine + a little shimmer, fast decay) tuned to D major pentatonic,
// so any mix of sounds stays in key. Quiet by default; switchable in Settings.

export type SoundName =
  | 'tap'
  | 'toggle'
  | 'send'
  | 'receive'
  | 'pluck'
  | 'story'
  | 'xp'
  | 'level'
  | 'right'
  | 'wrong'
  | 'tick'
  | 'flip'
  | 'copy'
  | 'warn'
  | 'sigil'
  | 'done'

export interface SoundPrefs {
  on: boolean
  volume: number // 0-1
  haptics: boolean
}

const PREFS_KEY = 'lore.sound'
const DEFAULTS: SoundPrefs = { on: true, volume: 0.6, haptics: true }
let prefs: SoundPrefs | null = null

export function getSoundPrefs(): SoundPrefs {
  if (prefs) return prefs
  try {
    prefs = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }
  } catch {
    prefs = { ...DEFAULTS }
  }
  return prefs!
}

export function setSoundPrefs(patch: Partial<SoundPrefs>) {
  prefs = { ...getSoundPrefs(), ...patch }
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    /* private mode */
  }
  if (master && ctx) master.gain.setTargetAtTime(prefs.volume * 0.5, ctx.currentTime, 0.02)
}

/* ------------------------------ audio graph ------------------------------ */

let ctx: AudioContext | null = null
let master: GainNode | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) {
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 4
    master = ctx.createGain()
    master.gain.value = getSoundPrefs().volume * 0.5
    master.connect(comp).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Browsers only allow audio after a gesture. Call once from a pointer/key handler. */
export function unlockAudio() {
  if (getSoundPrefs().on) audio()
}

// D major pentatonic, by scale step (0 = D4).
const PENTA = [0, 2, 4, 7, 9]
const hz = (step: number) => {
  const oct = Math.floor(step / 5)
  const semi = PENTA[((step % 5) + 5) % 5] + 12 * oct
  return 293.66 * 2 ** (semi / 12)
}

/** One music-box note. */
function bell(c: AudioContext, freq: number, at: number, dur = 0.5, gain = 0.3, type: OscillatorType = 'sine') {
  const g = c.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(gain, at + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  g.connect(master!)
  const partials: [number, number][] = [
    [1, 1],
    [2, 0.18],
    [3.01, 0.06],
  ]
  for (const [mul, amp] of partials) {
    const o = c.createOscillator()
    o.type = type
    o.frequency.value = freq * mul
    const pg = c.createGain()
    pg.gain.value = amp
    o.connect(pg).connect(g)
    o.start(at)
    o.stop(at + dur + 0.05)
  }
}

/** Band-passed noise, for taps and swooshes. */
function air(c: AudioContext, at: number, dur: number, from: number, to: number, gain: number) {
  const len = Math.ceil(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 1.4
  f.frequency.setValueAtTime(from, at)
  f.frequency.exponentialRampToValueAtTime(to, at + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(gain, at + dur * 0.3)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(f).connect(g).connect(master!)
  src.start(at)
  src.stop(at + dur)
}

const arp = (c: AudioContext, steps: number[], gap: number, dur: number, gain: number, t = c.currentTime) =>
  steps.forEach((s, i) => bell(c, hz(s), t + i * gap, dur, gain))

const VOICES: Record<SoundName, (c: AudioContext) => void> = {
  tap: (c) => air(c, c.currentTime, 0.035, 2600, 1800, 0.12),
  toggle: (c) => bell(c, hz(7), c.currentTime, 0.18, 0.14),
  send: (c) => {
    air(c, c.currentTime, 0.22, 600, 3200, 0.16)
    bell(c, hz(9), c.currentTime + 0.08, 0.25, 0.1)
  },
  receive: (c) => arp(c, [7, 9], 0.09, 0.5, 0.16),
  pluck: (c) => bell(c, hz(10 + Math.floor(Math.random() * 3)), c.currentTime, 0.3, 0.12),
  story: (c) => arp(c, [5, 7, 9, 12], 0.07, 0.7, 0.18),
  xp: (c) => {
    bell(c, hz(12), c.currentTime, 0.35, 0.1)
    bell(c, hz(14), c.currentTime + 0.05, 0.45, 0.08)
  },
  level: (c) => {
    const t = c.currentTime
    arp(c, [0, 2, 4, 5, 7, 9], 0.08, 0.9, 0.18, t)
    // the chord blooms after the run
    ;[5, 7, 9, 10].forEach((s) => bell(c, hz(s), t + 0.55, 1.8, 0.13))
    air(c, t + 0.5, 1.2, 5000, 9000, 0.05)
  },
  right: (c) => arp(c, [7, 10], 0.08, 0.45, 0.2),
  wrong: (c) => {
    const t = c.currentTime
    bell(c, hz(2), t, 0.3, 0.16, 'triangle')
    bell(c, hz(1) * 0.94, t + 0.11, 0.4, 0.14, 'triangle')
  },
  tick: (c) => bell(c, hz(12), c.currentTime, 0.08, 0.08),
  flip: (c) => air(c, c.currentTime, 0.16, 1200, 3800, 0.14),
  copy: (c) => arp(c, [9, 12], 0.05, 0.25, 0.1),
  warn: (c) => bell(c, hz(-1), c.currentTime, 0.35, 0.14, 'triangle'),
  sigil: (c) => arp(c, [0, 4, 7, 9, 12].sort(() => Math.random() - 0.5), 0.06, 0.6, 0.12),
  done: (c) => arp(c, [0, 5, 7, 10], 0.1, 0.9, 0.16),
}

const HAPTICS: Partial<Record<SoundName, number | number[]>> = {
  tap: 6,
  toggle: 8,
  send: 10,
  story: [12, 40, 12],
  level: [20, 60, 20, 60, 40],
  right: 15,
  wrong: [30, 40, 30],
  flip: 8,
  done: [15, 50, 15],
}

let lastTap = 0

export function play(name: SoundName) {
  const p = getSoundPrefs()
  if (p.haptics && HAPTICS[name] && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(HAPTICS[name]!)
    } catch {
      /* ignore */
    }
  }
  if (!p.on || p.volume <= 0) return
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lore:sound', { detail: name })) // for tests
  if (name === 'tap') {
    // a burst of taps (e.g. a click that also triggers another sound) shouldn't clatter
    const now = performance.now()
    if (now - lastTap < 60) return
    lastTap = now
  }
  const c = audio()
  if (!c || !master) return
  try {
    VOICES[name](c)
  } catch {
    /* audio is decoration; never break the app */
  }
}
