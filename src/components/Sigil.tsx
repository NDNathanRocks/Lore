// A generative crest: the user's avatar. Shape comes from their name; it grows
// petals as stories are added, rings as they level up, and takes the colour of the current mode.
import { useMemo } from 'react'
import { hash } from '../lib/lint'

interface Props {
  seed: string
  stories: number
  level: number
  color: string
  size?: number
  progress?: number // 0-1 toward next level
}

function rng(seed: string) {
  let x = parseInt(hash(seed), 36) || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return ((x >>> 0) % 10_000) / 10_000
  }
}

export function Sigil({ seed, stories, level, color, size = 96, progress = 0 }: Props) {
  const shape = useMemo(() => {
    const r = rng(seed || 'lore')
    const symmetry = 5 + Math.floor(r() * 4) // 5-8 fold
    const petalLen = 0.55 + r() * 0.2
    const petalW = 0.16 + r() * 0.1
    const twist = r() * 360
    const inner = 0.18 + r() * 0.08
    return { symmetry, petalLen, petalW, twist, inner }
  }, [seed])

  const c = 50
  const R = 46
  const petals = Math.min(shape.symmetry * 2, Math.max(shape.symmetry, stories))
  const ringCount = Math.min(4, Math.max(1, Math.ceil(level / 2)))
  const circ = 2 * Math.PI * R

  const petal = (i: number, n: number, len: number, w: number) => {
    const a = (i / n) * Math.PI * 2 + (shape.twist * Math.PI) / 180
    const tip = [c + Math.cos(a) * R * len, c + Math.sin(a) * R * len]
    const l = [c + Math.cos(a - w) * R * 0.34, c + Math.sin(a - w) * R * 0.34]
    const rr = [c + Math.cos(a + w) * R * 0.34, c + Math.sin(a + w) * R * 0.34]
    return `M${c} ${c} Q${l[0]} ${l[1]} ${tip[0]} ${tip[1]} Q${rr[0]} ${rr[1]} ${c} ${c}Z`
  }

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Your sigil">
      <defs>
        <radialGradient id={`sg-${seed}`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#2b2160" />
          <stop offset="100%" stopColor="#14122b" />
        </radialGradient>
      </defs>
      <circle cx={c} cy={c} r={R} fill={`url(#sg-${seed})`} />
      {/* level progress ring */}
      <circle cx={c} cy={c} r={R} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3" />
      <circle
        cx={c}
        cy={c}
        r={R}
        fill="none"
        stroke="#f2b33d"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${circ * Math.max(0.02, progress)} ${circ}`}
        transform={`rotate(-90 ${c} ${c})`}
      />
      {Array.from({ length: ringCount }).map((_, i) => (
        <circle key={i} cx={c} cy={c} r={R * (0.8 - i * 0.12)} fill="none" stroke={color} strokeOpacity={0.25 + i * 0.1} strokeWidth="0.8" strokeDasharray={i % 2 ? '2 3' : undefined} />
      ))}
      <g style={{ mixBlendMode: 'screen' }}>
        {Array.from({ length: shape.symmetry }).map((_, i) => (
          <path key={`b${i}`} d={petal(i, shape.symmetry, shape.petalLen * 0.95, shape.petalW * 1.4)} fill={color} fillOpacity={0.55} />
        ))}
        {Array.from({ length: petals }).map((_, i) => (
          <path key={`p${i}`} d={petal(i + 0.5, petals, shape.petalLen * 0.7, shape.petalW)} fill="#f3f1fb" fillOpacity={i < stories ? 0.85 : 0.12} />
        ))}
      </g>
      <circle cx={c} cy={c} r={R * shape.inner} fill="#f2b33d" />
      <circle cx={c} cy={c} r={R * shape.inner * 0.45} fill="#14122b" />
    </svg>
  )
}
