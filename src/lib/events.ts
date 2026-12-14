// Tiny event bus for toasts and XP pops.
export interface Toast {
  id: number
  text: string
  tone?: 'xp' | 'info' | 'warn' | 'error'
  action?: { label: string; href: string }
}

type Listener = (t: Toast) => void
const listeners = new Set<Listener>()
let n = 0

export function toast(text: string, tone: Toast['tone'] = 'info', action?: Toast['action']) {
  const t = { id: ++n, text, tone, action }
  listeners.forEach((l) => l(t))
}

export function onToast(l: Listener) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/* ------------------------------ Celebrations ----------------------------- */
// XP and level-ups get their own moments instead of stacking toasts.
export type Celebration = { type: 'xp'; points: number; label?: string } | { type: 'level'; level: number }
type CListener = (c: Celebration) => void
const cListeners = new Set<CListener>()

export function celebrate(c: Celebration) {
  cListeners.forEach((l) => l(c))
}

export function onCelebrate(l: CListener) {
  cListeners.add(l)
  return () => {
    cListeners.delete(l)
  }
}
