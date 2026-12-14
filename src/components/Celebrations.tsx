import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useCountUp } from '../lib/useCountUp'
import { onCelebrate } from '../lib/events'
import { useProfile, useStories } from '../lib/hooks'
import { levelProgress, levelTitle } from '../lib/level'
import { modeOf } from '../lib/modes'
import { play } from '../lib/sound'
import { Sigil } from './Sigil'

export function CountUp({ value, ms }: { value: number; ms?: number }) {
  return <>{useCountUp(value, ms)}</>
}

function XpChip({ points, label, gen }: { points: number; label?: string; gen: number }) {
  const shown = useCountUp(points, 450)
  return (
    <div className="xp-chip" key={gen} role="status">
      <span className="xp-star" aria-hidden>
        ✦
      </span>
      <b>+{shown} XP</b>
      {label && <span className="xp-label">{label}</span>}
    </div>
  )
}

export function Celebrations() {
  const [xp, setXp] = useState<{ points: number; label?: string; gen: number } | null>(null)
  const [level, setLevel] = useState<number | null>(null)
  const hide = useRef<number | undefined>(undefined)
  const closeLevel = useCallback(() => setLevel(null), [])

  useEffect(
    () =>
      onCelebrate((c) => {
        if (c.type === 'xp') {
          play('xp')
          // XP that arrives in a burst adds up in one chip instead of stacking
          setXp((cur) => (cur ? { points: cur.points + c.points, label: c.label, gen: cur.gen } : { points: c.points, label: c.label, gen: Date.now() }))
          window.clearTimeout(hide.current)
          hide.current = window.setTimeout(() => setXp(null), 2200)
        } else {
          setLevel(c.level)
        }
      }),
    [],
  )

  return (
    <>
      {xp && <XpChip {...xp} />}
      {level !== null && <LevelUp level={level} onClose={closeLevel} />}
    </>
  )
}

function LevelUp({ level, onClose }: { level: number; onClose: () => void }) {
  const profile = useProfile()
  const stories = useStories()
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    play('level')
    btn.current?.focus()
    const auto = window.setTimeout(onClose, 5500) // a moment, not a roadblock
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => {
      window.clearTimeout(auto)
      window.removeEventListener('keydown', k)
    }
  }, [onClose])

  const color = modeOf(profile?.mode).color
  const petals = Array.from({ length: 18 }, (_, i) => ({
    '--a': `${(i / 18) * 360 + (i % 3) * 7}deg`,
    '--d': `${110 + ((i * 37) % 70)}px`,
    '--delay': `${0.35 + (i % 6) * 0.04}s`,
    '--c': i % 3 === 0 ? 'var(--gold)' : i % 3 === 1 ? color : '#f3f1fb',
  }))

  return (
    <div className="levelup" role="dialog" aria-modal="true" aria-labelledby="levelup-title" onClick={onClose}>
      <div className="levelup-inner" onClick={(e) => e.stopPropagation()}>
        <div className="levelup-sigil">
          <div className="levelup-glow" aria-hidden />
          {petals.map((style, i) => (
            <i key={i} className="levelup-petal" style={style as CSSProperties} aria-hidden />
          ))}
          <Sigil seed={profile?.name || 'lore'} stories={stories?.length ?? 0} level={level} color={color} size={168} progress={profile ? levelProgress(profile.xp).pct : 0} />
        </div>
        <p className="levelup-kicker">Your character grew</p>
        <h2 id="levelup-title" className="levelup-title">
          Level {level}
        </h2>
        <p className="levelup-sub">{levelTitle(level)}</p>
        <button ref={btn} className="btn primary" onClick={onClose}>
          Keep going
        </button>
      </div>
    </div>
  )
}
