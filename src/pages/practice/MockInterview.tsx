import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Back, Busy, By, VoiceTextarea } from '../../components/ui'
import { scoreAnswer } from '../../lib/ai/tasks'
import { COMPETENCIES } from '../../lib/competencies'
import { db, uid } from '../../lib/db'
import { toast } from '../../lib/events'
import { useProfile, useStories } from '../../lib/hooks'
import { XP } from '../../lib/level'
import { award } from '../../lib/store'

type Scored = Awaited<ReturnType<typeof scoreAnswer>>['data']

const pickQuestion = (avoid?: string) => {
  const all = COMPETENCIES.flatMap((c) => c.questions.map((q) => ({ q, c: c.id })))
  let x = all[Math.floor(Math.random() * all.length)]
  if (x.q === avoid) x = all[(all.indexOf(x) + 1) % all.length]
  return x.q
}

export default function MockInterview() {
  const profile = useProfile()
  const stories = useStories()
  const [question, setQuestion] = useState(() => pickQuestion())
  const [isFollowUp, setIsFollowUp] = useState(false)
  const [answer, setAnswer] = useState('')
  const [started, setStarted] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ data: Scored; by: 'ai' | 'rules' } | null>(null)
  const [custom, setCustom] = useState(false)

  useEffect(() => {
    if (!started || result) return
    const t = window.setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 500)
    return () => window.clearInterval(t)
  }, [started, result])
  useEffect(() => {
    if (answer && !started) setStarted(Date.now())
  }, [answer, started])

  const best = useMemo(() => stories?.find((s) => s.id === result?.data.bestStoryId), [stories, result])

  if (!profile || !stories) return null

  const submit = async () => {
    setBusy(true)
    const r = await scoreAnswer(profile, question, answer, stories)
    setBusy(false)
    setResult({ data: r.data, by: r.by })
    if (r.error) toast(`AI unavailable, used the offline coach. ${r.error}`, 'warn')
    await db.practice.add({ id: uid(), kind: 'mock', score: r.data.score, detail: question, createdAt: Date.now() })
    await award(XP.mock, 'mock interview')
  }

  const next = (q: string, followUp: boolean) => {
    setQuestion(q)
    setIsFollowUp(followUp)
    setAnswer('')
    setResult(null)
    setStarted(null)
    setElapsed(0)
  }

  const mm = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`

  return (
    <div className="stack">
      <header className="spread">
        <Back to="/practice" label="Quit" />
        <span className="small muted">{isFollowUp ? 'Follow-up' : 'Mock interview'}</span>
      </header>

      <section className="stack-sm">
        {custom ? (
          <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} aria-label="Your question" autoFocus />
        ) : (
          <p className="drill-q">{question}</p>
        )}
        {!result && !isFollowUp && (
          <div className="row">
            <button className="link-btn small" onClick={() => next(pickQuestion(question), false)}>
              Different question
            </button>
            <button className="link-btn small" onClick={() => setCustom(!custom)}>
              {custom ? 'Done' : 'Write my own'}
            </button>
          </div>
        )}
      </section>

      {!result ? (
        <>
          <p className="small muted">
            Answer as if you're in the room. Tap the mic and say it out loud, it's the best practice. Aim for 1 to 2 minutes.
          </p>
          <VoiceTextarea label="Your answer" value={answer} onChange={setAnswer} rows={9} placeholder="Start talking or typing…" />
          <div className="spread">
            <span className={`small ${elapsed > 150 ? '' : 'muted'}`} style={elapsed > 150 ? { color: '#a3214a', fontWeight: 650 } : undefined}>
              {started ? `${mm} elapsed` : 'Timer starts when you do'}
            </span>
            <span className="tiny muted">{answer.trim() ? `${answer.trim().split(/\s+/).length} words` : ''}</span>
          </div>
          <button className="btn primary block" onClick={submit} disabled={answer.trim().split(/\s+/).length < 8 || busy}>
            <Busy busy={busy}>Score my answer</Busy>
          </button>
        </>
      ) : (
        <>
          <section className="card stack">
            <div className="spread">
              <div>
                <div className="big-score">{result.data.score}</div>
                <p className="small muted">out of 100</p>
              </div>
              <By by={result.by} />
            </div>
            <div className="chips">
              <span className={`chip ${result.data.lint.star.situation ? 'mint' : 'rose'}`}>Situation</span>
              <span className={`chip ${result.data.lint.star.action ? 'mint' : 'rose'}`}>Action</span>
              <span className={`chip ${result.data.lint.star.result ? 'mint' : 'rose'}`}>Result</span>
              <span className={`chip ${result.data.lint.iCount >= result.data.lint.weCount ? 'mint' : 'rose'}`}>
                "I" {result.data.lint.iCount} · "we" {result.data.lint.weCount}
              </span>
              <span className={`chip ${result.data.lint.hasNumber ? 'mint' : 'rose'}`}>{result.data.lint.hasNumber ? 'Has a number' : 'No number'}</span>
              <span className={`chip ${result.data.lint.seconds < 30 || result.data.lint.seconds > 150 ? 'rose' : 'mint'}`}>~{result.data.lint.seconds}s spoken</span>
            </div>
            {result.data.wentWell.length > 0 && (
              <div className="stack-sm">
                <h3>What worked</h3>
                <ul className="kbd-list">
                  {result.data.wentWell.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.data.improve.length > 0 && (
              <div className="stack-sm">
                <h3>Next time</h3>
                <ul className="kbd-list">
                  {result.data.improve.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}
            {best && (
              <p className="small">
                Best story from your bank for this: <Link to={`/stories/${best.id}`}>{best.title}</Link>
              </p>
            )}
          </section>
          <section className="card gold stack-sm">
            <span className="small" style={{ fontWeight: 700, color: '#7a5400' }}>
              The interviewer follows up
            </span>
            <p className="drill-q" style={{ fontSize: '1.25rem' }}>
              {result.data.followUp}
            </p>
            <button className="btn block" onClick={() => next(result.data.followUp, true)}>
              Answer the follow-up
            </button>
          </section>
          <div className="row">
            <Link className="btn ghost grow" to="/practice">
              Done
            </Link>
            <button className="btn primary grow" onClick={() => next(pickQuestion(question), false)}>
              New question
            </button>
          </div>
        </>
      )}
    </div>
  )
}
