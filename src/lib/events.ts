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
