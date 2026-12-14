import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { onToast, type Toast } from '../lib/events'
import { play } from '../lib/sound'
import { useDictation } from '../lib/speech'
import { Icon } from './Icon'

export function TabBar() {
  const tab = (to: string, label: string, icon: string) => (
    <NavLink to={to} end={to === '/'} viewTransition className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
      <Icon name={icon} />
      {label}
    </NavLink>
  )
  return (
    <nav className="tabbar" aria-label="Main">
      {tab('/', 'Sheet', 'sheet')}
      {tab('/stories', 'Stories', 'book')}
      <NavLink to="/capture" viewTransition className={({ isActive }) => `tab-capture${isActive ? ' active' : ''}`} aria-label="Capture">
        <Icon name="plus" size={28} stroke={2.4} />
      </NavLink>
      {tab('/practice', 'Practice', 'bolt')}
      {tab('/prep', 'Prep', 'target')}
    </nav>
  )
}

export function Toasts() {
  const [items, setItems] = useState<Toast[]>([])
  useEffect(
    () =>
      onToast((t) => {
        if (t.tone === 'error' || t.tone === 'warn') play('warn')
        setItems((xs) => [...xs.slice(-2), t])
        setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), t.tone === 'error' ? 6000 : 3200)
      }),
    [],
  )
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.tone ?? ''}`}>
          <span>{t.text}</span>
          {t.action && <a href={t.action.href}>{t.action.label}</a>}
        </div>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', k)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        {children}
      </div>
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  )
}

export function ScorePill({ score, label }: { score: number; label?: string }) {
  const cls = score >= 75 ? '' : score >= 50 ? 'mid' : 'low'
  return (
    <span className={`score-pill ${cls}`} title={label ?? 'Story strength'} aria-label={`${label ?? 'Strength'} ${score} out of 100`}>
      {score}
    </span>
  )
}

export function Pride({ n }: { n: number }) {
  return (
    <span className="pride" aria-label={`Pride ${n} of 5`}>
      {'★'.repeat(n)}
      <span style={{ opacity: 0.25 }}>{'★'.repeat(5 - n)}</span>
    </span>
  )
}

export function Back({ to, label = 'Back' }: { to?: string; label?: string }) {
  const nav = useNavigate()
  return (
    <button className="icon-btn" aria-label={label} onClick={() => (to ? nav(to) : history.length > 1 ? nav(-1) : nav('/'))}>
      <Icon name="back" />
    </button>
  )
}

export function By({ by }: { by: 'ai' | 'rules' }) {
  return <span className={`badge-ai ${by === 'rules' ? 'rules' : ''}`}>{by === 'ai' ? 'AI' : 'Offline coach'}</span>
}

export function Busy({ busy, children }: { busy: boolean; children: ReactNode }) {
  return busy ? (
    <>
      <span className="spinner" aria-hidden /> <span>Working…</span>
    </>
  ) : (
    <>{children}</>
  )
}

/** A textarea with a mic button that appends dictation. */
export function VoiceTextarea({
  value,
  onChange,
  placeholder,
  rows = 4,
  label,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  label: string
  autoFocus?: boolean
}) {
  const d = useDictation(onChange)
  return (
    <div className="stack-sm">
      <div style={{ position: 'relative' }}>
        <textarea
          className="textarea"
          aria-label={label}
          value={value}
          rows={rows}
          placeholder={placeholder}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          style={{ paddingRight: d.supported ? 52 : undefined }}
        />
        {d.supported && (
          <button
            type="button"
            className={`icon-btn ${d.listening ? 'on listening-glow' : ''}`}
            style={{ position: 'absolute', right: 4, top: 4 }}
            aria-label={d.listening ? 'Stop dictation' : 'Dictate'}
            aria-pressed={d.listening}
            onClick={() => (d.listening ? d.stop() : d.start(value))}
          >
            <Icon name={d.listening ? 'stop' : 'mic'} />
          </button>
        )}
      </div>
      {d.error && <p className="tiny" style={{ color: '#a3214a' }}>{d.error}</p>}
    </div>
  )
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    play('copy')
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
