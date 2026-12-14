import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { CountUp } from '../../components/Celebrations'
import { Back, Empty } from '../../components/ui'
import { COMPETENCIES, competencyLabel } from '../../lib/competencies'
import { db, uid } from '../../lib/db'
import { useStories } from '../../lib/hooks'
import { XP } from '../../lib/level'
import { play } from '../../lib/sound'
import { award } from '../../lib/store'
import { firstSentenceOf } from '../../lib/text'
import type { Story } from '../../lib/types'

const ROUNDS = 5
const SECONDS = 8

interface Round {
  question: string
  competency: string
  options: Story[]
  correct: Set<string>
}

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function buildRounds(stories: Story[], n = ROUNDS): Round[] {
  const usable = stories.filter((s) => s.competencies.length && s.action.trim())
  const comps = shuffle(COMPETENCIES.filter((c) => usable.some((s) => s.competencies.includes(c.id))))
  const rounds: Round[] = []
  for (let i = 0; rounds.length < n && comps.length && i < n * 3; i++) {
    const c = comps[i % comps.length]
    const right = usable.filter((s) => s.competencies.includes(c.id))
    const wrong = usable.filter((s) => !s.competencies.includes(c.id))
    const pick = shuffle(right)[0]
    const options = shuffle([pick, ...shuffle(wrong).slice(0, 3)])
    if (options.length < 2 && usable.length >= 2) options.push(...shuffle(usable.filter((s) => s.id !== pick.id)).slice(0, 1))
    const question = shuffle(c.questions)[0]
    if (rounds.some((r) => r.question === question)) continue
    rounds.push({ question, competency: c.id, options: shuffle(options), correct: new Set(right.map((s) => s.id)) })
  }
  return rounds
}

export default function QuickDraw() {
  const stories = useStories()
  const [seed, setSeed] = useState(0)
  const rounds = useMemo(() => (stories ? buildRounds(stories) : []), [stories?.length, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [results, setResults] = useState<boolean[]>([])
  const [left, setLeft] = useState(SECONDS)
  const timer = useRef<number | undefined>(undefined)
  const done = i >= rounds.length && rounds.length > 0

  useEffect(() => {
    if (done || picked || !rounds.length) return
    setLeft(SECONDS)
    const start = Date.now()
    let lastTick = Math.ceil(SECONDS)
    timer.current = window.setInterval(() => {
      const l = SECONDS - (Date.now() - start) / 1000
      if (l <= 0) {
        window.clearInterval(timer.current)
        play('wrong')
        setPicked('__timeout')
        setResults((r) => [...r, false])
      } else {
        // tick through the last three seconds
        const sec = Math.ceil(l)
        if (sec < lastTick) {
          lastTick = sec
          if (sec <= 3) play('tick')
        }
        setLeft(l)
      }
    }, 100)
    return () => window.clearInterval(timer.current)
  }, [i, picked, done, rounds.length])

  useEffect(() => {
    if (!done) return
    const score = Math.round((results.filter(Boolean).length / rounds.length) * 100)
    void db.practice.add({ id: uid(), kind: 'quickdraw', score, createdAt: Date.now() })
    if (results.every(Boolean)) play('done')
    void award(results.filter(Boolean).length * XP.quickdraw + 5, 'quick draw')
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!stories) return null
  if (rounds.length === 0)
    return (
      <div className="stack">
        <Back to="/practice" />
        <Empty title="Not enough tagged stories yet" action={<Link className="btn sm" to="/capture">Add stories</Link>}>
          Quick Draw needs stories tagged with competencies. Add a couple, or tag existing ones in the editor.
        </Empty>
      </div>
    )

  if (done) {
    const right = results.filter(Boolean).length
    const missed = rounds.filter((_, k) => !results[k])
    return (
      <div className="stack">
        <Back to="/practice" />
        <div className="card stack" style={{ textAlign: 'center', alignItems: 'center' }}>
          <p className="muted">Quick Draw</p>
          <div className="big-score">
            <CountUp value={right} ms={900} />/{rounds.length}
          </div>
          <div className="result-dots" aria-hidden>
            {results.map((ok, k) => (
              <i key={k} className={ok ? 'ok' : ''} style={{ animationDelay: `${k * 90}ms` }} />
            ))}
          </div>
          <p>{right === rounds.length ? 'Flawless recall.' : right >= rounds.length - 1 ? 'Sharp.' : 'Recall gets faster every round. Go again?'}</p>
        </div>
        {missed.length > 0 && (
          <section className="card stack-sm">
            <h3>Worth another look</h3>
            {missed.map((r) => (
              <div key={r.question} className="stack-sm" style={{ paddingBottom: 8 }}>
                <p style={{ fontWeight: 600 }}>{r.question}</p>
                <p className="small muted">
                  Good picks:{' '}
                  {r.options
                    .filter((o) => r.correct.has(o.id))
                    .map((o) => (
                      <Link key={o.id} to={`/stories/${o.id}`}>
                        {o.title}
                      </Link>
                    ))}{' '}
                  ({competencyLabel(r.competency).toLowerCase()})
                </p>
              </div>
            ))}
          </section>
        )}
        <div className="row">
          <Link to="/practice" className="btn ghost grow">
            Done
          </Link>
          <button
            className="btn primary grow"
            onClick={() => {
              setSeed((s) => s + 1)
              setI(0)
              setResults([])
              setPicked(null)
            }}
          >
            Play again
          </button>
        </div>
      </div>
    )
  }

  const r = rounds[i]
  const choose = (id: string) => {
    if (picked) return
    window.clearInterval(timer.current)
    play(r.correct.has(id) ? 'right' : 'wrong')
    setPicked(id)
    setResults((x) => [...x, r.correct.has(id)])
  }
  let combo = 0
  for (let k = results.length - 1; k >= 0 && results[k]; k--) combo++

  return (
    <div className="stack">
      <header className="spread">
        <Back to="/practice" label="Quit" />
        <span className="row" style={{ gap: 10 }}>
          {combo >= 2 && (
            <span className="combo" key={combo}>
              {combo} in a row
            </span>
          )}
          <span className="small muted">
            Round {i + 1} of {rounds.length}
          </span>
        </span>
      </header>
      <div className={`timer${!picked && left <= 3 ? ' urgent' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={SECONDS} aria-valuenow={Math.ceil(left)} aria-label="Time left">
        <i style={{ transform: `scaleX(${picked ? 0 : left / SECONDS})` }} />
      </div>
      <p className="drill-q" aria-live="polite">
        {r.question}
      </p>
      <p className="small muted">Which story would you tell?</p>
      <div className="stack-sm">
        {r.options.map((o) => {
          const state = picked ? (r.correct.has(o.id) ? 'right' : picked === o.id ? 'wrong' : '') : ''
          return (
            <button key={o.id} data-sound="own" className={`option ${state}`} onClick={() => choose(o.id)} disabled={!!picked}>
              <span className="grow">
                {o.title}
                {picked && state === 'right' && <span className="tiny muted" style={{ display: 'block', fontWeight: 500 }}>{o.zoom?.hook || firstSentenceOf(o.action)}</span>}
              </span>
              {state === 'right' && '✓'}
              {state === 'wrong' && '✕'}
            </button>
          )
        })}
      </div>
      {picked && (
        <div className="stack-sm">
          <p style={{ fontWeight: 650 }}>
            {picked === '__timeout' ? 'Out of time.' : r.correct.has(picked) ? 'Yes. That one fits.' : `That one isn't tagged ${competencyLabel(r.competency).toLowerCase()}.`}
          </p>
          <button className="btn primary block" onClick={() => { setPicked(null); setI(i + 1) }} autoFocus>
            {i + 1 < rounds.length ? 'Next question' : 'See results'}
          </button>
        </div>
      )}
    </div>
  )
}
