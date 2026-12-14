import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Back, Empty } from '../../components/ui'
import { db, uid } from '../../lib/db'
import { useCards } from '../../lib/hooks'
import { XP } from '../../lib/level'
import { schedule, type Grade } from '../../lib/srs'
import { play } from '../../lib/sound'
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
      play('done')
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
  const reveal = () => {
    if (shown) return
    play('flip')
    setShown(true)
  }
  const grade = async (g: Grade) => {
    play(g === 'good' || g === 'easy' ? 'right' : 'toggle')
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
      <KeyHandler shown={shown} reveal={reveal} grade={grade} />
      <header className="spread">
        <Back to="/practice" label="Quit" />
        <span className="small muted">{queue.length} left</span>
      </header>
      <div
        key={`${card.id}-${reviewed}`}
        className={`flip-card${shown ? ' flipped' : ''}`}
        onClick={reveal}
        role={shown ? undefined : 'button'}
        tabIndex={shown ? -1 : 0}
        aria-label={shown ? undefined : 'Flip card'}
        onKeyDown={(e) => {
          if (!shown && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault()
            reveal()
          }
        }}
        data-sound="own"
      >
        <div className="flip-inner">
          <div className="flashcard face front-face" aria-hidden={shown}>
            <div className="stack-sm">
              <span className="chip" style={{ alignSelf: 'flex-start' }}>
                {BEAT_LABEL[card.beat]}
              </span>
              <p className="front">{card.front}</p>
            </div>
            <p className="muted small">Say it out loud first, in your own words. Then tap to check.</p>
          </div>
          <div className="flashcard face back-face" aria-hidden={!shown}>
            <div className="stack-sm">
              <span className="chip" style={{ alignSelf: 'flex-start' }}>
                {BEAT_LABEL[card.beat]}
              </span>
              <p className="front small muted">{card.front}</p>
            </div>
            {shown && <p className="back">{card.back}</p>}
          </div>
        </div>
      </div>
      {!shown ? (
        <button className="btn primary block" data-sound="own" onClick={reveal} autoFocus>
          Show answer <kbd className="kbd">Space</kbd>
        </button>
      ) : (
        <div className="grades" data-sound="own">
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

/** Space flips; 1-4 grade. For practising at a keyboard. */
function KeyHandler({ shown, reveal, grade }: { shown: boolean; reveal: () => void; grade: (g: Grade) => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return
      // a focused button or the card already reacts to Space/Enter natively
      if (!shown && e.key === ' ' && !t.closest('button, [role="button"]')) {
        e.preventDefault()
        reveal()
      } else if (shown && ['1', '2', '3', '4'].includes(e.key)) {
        grade((['again', 'hard', 'good', 'easy'] as Grade[])[Number(e.key) - 1])
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [shown, reveal, grade])
  return null
}
