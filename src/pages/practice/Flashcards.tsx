import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Back, Empty } from '../../components/ui'
import { db, uid } from '../../lib/db'
import { useCards } from '../../lib/hooks'
import { XP } from '../../lib/level'
import { schedule, type Grade } from '../../lib/srs'
import { award } from '../../lib/store'
import { timeUntil } from '../../lib/text'
import type { Card } from '../../lib/types'

const BEAT_LABEL: Record<Card['beat'], string> = { hook: 'Hook', action: 'Your action', number: 'The number', askBack: 'Ask back' }

export default function Flashcards() {
  const cards = useCards()
  const [queue, setQueue] = useState<Card[] | null>(null)
  const [shown, setShown] = useState(false)
  const [reviewed, setReviewed] = useState(0)

  useEffect(() => {
    if (!cards || queue) return
    const due = cards.filter((c) => c.due <= Date.now()).sort((a, b) => a.due - b.due)
    setQueue(due.slice(0, 20))
  }, [cards, queue])

  useEffect(() => {
    if (queue && queue.length === 0 && reviewed > 0) {
      void db.practice.add({ id: uid(), kind: 'flashcards', score: 100, detail: `${reviewed} cards`, createdAt: Date.now() })
      void award(reviewed * XP.flashcard, `${reviewed} cards reviewed`)
    }
  }, [queue, reviewed])

  if (!cards || !queue) return null

  if (cards.length === 0)
    return (
      <div className="stack">
        <Back to="/practice" />
        <Empty title="No cards yet" action={<Link className="btn sm" to="/capture">Add a story</Link>}>
          Each story makes cards for its hook, your key action and its number.
        </Empty>
      </div>
    )

  if (queue.length === 0) {
    const next = cards.reduce((m, c) => Math.min(m, c.due), Infinity)
    return (
      <div className="stack">
        <Back to="/practice" />
        <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          <div className="big-score">✓</div>
          <h2>{reviewed ? `${reviewed} reviewed. All caught up.` : 'All caught up.'}</h2>
          <p className="muted small">Next card is due {timeUntil(next)}. Spacing it out is what makes it stick.</p>
          <button className="btn ghost sm" onClick={() => setQueue([...cards].sort(() => Math.random() - 0.5).slice(0, 10))}>
            Practise 10 anyway
          </button>
        </div>
      </div>
    )
  }

  const card = queue[0]
  const grade = async (g: Grade) => {
    const next = schedule(card, g)
    await db.cards.put(next)
    setReviewed((n) => n + 1)
    setShown(false)
    setQueue((q) => {
      const rest = q!.slice(1)
      return g === 'again' ? [...rest, next] : rest
    })
  }

  return (
    <div className="stack">
      <header className="spread">
        <Back to="/practice" label="Quit" />
        <span className="small muted">{queue.length} left</span>
      </header>
      <div className="flashcard">
        <div className="stack-sm">
          <span className="chip" style={{ alignSelf: 'flex-start' }}>
            {BEAT_LABEL[card.beat]}
          </span>
          <p className="front">{card.front}</p>
        </div>
        {shown ? (
          <p className="back">{card.back}</p>
        ) : (
          <p className="muted small">Say it out loud first, in your own words. Then check.</p>
        )}
      </div>
      {!shown ? (
        <button className="btn primary block" onClick={() => setShown(true)} autoFocus>
          Show answer
        </button>
      ) : (
        <div className="grades">
          <button className="btn danger" onClick={() => grade('again')}>
            Again<small>forgot</small>
          </button>
          <button className="btn ghost" onClick={() => grade('hard')}>
            Hard<small>slow</small>
          </button>
          <button className="btn soft" onClick={() => grade('good')}>
            Good<small>got it</small>
          </button>
          <button className="btn primary" onClick={() => grade('easy')}>
            Easy<small>instant</small>
          </button>
        </div>
      )}
    </div>
  )
}
