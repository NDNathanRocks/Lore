import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { Empty } from '../components/ui'
import { useCards, usePractice, useStories } from '../lib/hooks'
import { PRINCIPLE_BY_ID } from '../lib/research'
import { plural, timeAgo } from '../lib/text'

export default function Practice() {
  const stories = useStories()
  const cards = useCards()
  const logs = usePractice()
  if (!stories || !cards || !logs) return null
  const due = cards.filter((c) => c.due <= Date.now()).length
  const last = (k: string) => logs.find((l) => l.kind === k)
  const enough = stories.filter((s) => s.action.trim()).length >= 2

  const tile = (to: string, icon: string, title: string, body: string, meta: string, disabled = false) => (
    <Link to={disabled ? '#' : to} className="card card-link stack-sm" aria-disabled={disabled} style={disabled ? { opacity: 0.55, pointerEvents: 'none' } : undefined}>
      <div className="row">
        <span className="star-letter" style={{ background: 'var(--violet)', color: '#fff' }}>
          <Icon name={icon} size={18} />
        </span>
        <h2 className="grow" style={{ fontSize: '1.15rem' }}>
          {title}
        </h2>
      </div>
      <p className="muted small">{body}</p>
      <p className="tiny" style={{ fontWeight: 650, color: 'var(--violet)' }}>
        {meta}
      </p>
    </Link>
  )

  const qd = last('quickdraw')
  const mk = last('mock')
  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <h1>Practice</h1>
          <p className="muted small">Train recall, not scripts.</p>
        </div>
      </header>

      {!enough && (
        <Empty title="Practice works best with a few stories" action={<Link className="btn sm" to="/capture">Add stories with the biographer</Link>}>
          Quick Draw needs at least two stories to choose from. Mock interviews work any time.
        </Empty>
      )}

      {tile(
        '/practice/quickdraw',
        'shuffle',
        'Quick Draw',
        'A question appears. You have 8 seconds to pick the right story. Recalling the right story under pressure is exactly what interviews test.',
        qd ? `Last: ${qd.score}% · ${timeAgo(qd.createdAt)}` : '5 rounds · about a minute',
        !enough,
      )}
      {tile(
        '/practice/mock',
        'mic',
        'Mock interview',
        'Answer out loud or by typing. Get scored on STAR coverage, "I" vs "we", length and specificity, then face the follow-up.',
        mk ? `Last: ${mk.score}/100 · ${timeAgo(mk.createdAt)}` : 'One question · 2 minutes',
      )}
      {tile(
        '/practice/cards',
        'cards',
        'Story beats',
        'Spaced flashcards on each story’s hook, your key action and the number. Remember the shape without sounding memorised.',
        cards.length ? (due ? `${plural(due, 'card')} due now` : 'All caught up') : 'Cards appear as you add stories',
        cards.length === 0,
      )}

      <section className="card tint stack-sm">
        <h3>Why it works</h3>
        <p className="small">{PRINCIPLE_BY_ID['retrieval'].gist}</p>
        <p className="small">{PRINCIPLE_BY_ID['not-a-script'].gist}</p>
        <Link to="/research" className="small">
          All the research
        </Link>
      </section>
    </div>
  )
}
