import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { Empty, ScorePill } from '../components/ui'
import { COMPETENCIES, competencyLabel } from '../lib/competencies'
import { storyStrength } from '../lib/heuristics'
import { useStories } from '../lib/hooks'
import { MODES, modeOf } from '../lib/modes'
import { createStory } from '../lib/store'
import { firstSentenceOf, formatWhen } from '../lib/text'

type Sort = 'recent' | 'strongest' | 'proudest'

export default function Stories() {
  const stories = useStories()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('recent')
  const nav = useNavigate()
  const c = params.get('c') ?? ''
  const m = params.get('m') ?? ''

  const list = useMemo(() => {
    if (!stories) return []
    const needle = q.trim().toLowerCase()
    return stories
      .filter((s) => (!c || s.competencies.includes(c)) && (!m || s.modes.includes(m)))
      .filter((s) => !needle || [s.title, s.situation, s.task, s.action, s.result].join(' ').toLowerCase().includes(needle))
      .sort((a, b) =>
        sort === 'strongest' ? storyStrength(b) - storyStrength(a) : sort === 'proudest' ? b.pride - a.pride || b.impact - a.impact : b.updatedAt - a.updatedAt,
      )
  }, [stories, q, c, m, sort])

  if (!stories) return null

  const setFilter = (k: 'c' | 'm', v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const blank = async () => {
    const s = await createStory({ title: 'New story', situation: '', task: '', action: '', result: '', competencies: [], proof: [] }, 'manual', true)
    nav(`/stories/${s.id}?edit=1`)
  }

  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <h1>Stories</h1>
          <p className="muted small">
            {stories.length} in your bank · {stories.filter((s) => s.status === 'ready').length} ready to tell
          </p>
        </div>
        <button className="btn ghost sm" onClick={blank}>
          <Icon name="edit" size={16} /> Write one
        </button>
      </header>

      {stories.length === 0 ? (
        <Empty
          title="Your story bank is empty"
          action={
            <div className="row wrap">
              <Link className="btn primary" to="/capture">
                Talk to the biographer
              </Link>
              <Link className="btn ghost" to="/import">
                Import a resume
              </Link>
            </div>
          }
        >
          Stories come from talking about what you did. Tell the biographer about a bug you fixed, a project you shipped or a
          time things went wrong. It shapes them into STAR stories for you.
        </Empty>
      ) : (
        <>
          <input className="input" type="search" placeholder="Search your stories" aria-label="Search stories" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="scroller" aria-label="Filter by competency">
            <button className={`chip ${!c ? 'on' : 'outline'}`} onClick={() => setFilter('c', '')}>
              All
            </button>
            {COMPETENCIES.map((x) => (
              <button key={x.id} className={`chip ${c === x.id ? 'on' : 'outline'}`} onClick={() => setFilter('c', c === x.id ? '' : x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <div className="spread">
            <div className="scroller" style={{ margin: 0, padding: 0 }} aria-label="Filter by mode">
              {MODES.map((x) => (
                <button
                  key={x.id}
                  className={`chip ${m === x.id ? 'on' : 'outline'}`}
                  onClick={() => setFilter('m', m === x.id ? '' : x.id)}
                  style={m === x.id ? { background: x.color, color: x.ink } : undefined}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <select className="select" style={{ width: 'auto', padding: '6px 10px' }} aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="recent">Recent</option>
              <option value="strongest">Strongest</option>
              <option value="proudest">Proudest</option>
            </select>
          </div>
          {list.length === 0 && (
            <Empty
              title={c ? `No ${competencyLabel(c).toLowerCase()} stories yet` : 'Nothing matches'}
              action={c ? <Link className="btn sm" to={`/capture?topic=${c}`}>Find one with the biographer</Link> : undefined}
            >
              {c ? COMPETENCIES.find((x) => x.id === c)?.blurb : 'Try a different search.'}
            </Empty>
          )}
          {list.map((s) => (
            <Link key={s.id} to={`/stories/${s.id}`} className="card card-link story-card">
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <h3>{s.title}</h3>
                <ScorePill score={s.coach?.overall ?? 0} />
              </div>
              <p className="hook">{s.zoom?.hook || firstSentenceOf(s.action) || firstSentenceOf(s.situation) || 'Empty draft. Tap to fill it in.'}</p>
              <div className="row wrap" style={{ gap: 6 }}>
                {s.status === 'ready' ? <span className="chip mint">Ready</span> : <span className="chip gold">Draft</span>}
                {s.competencies.slice(0, 3).map((x) => (
                  <span key={x} className="chip">
                    {competencyLabel(x)}
                  </span>
                ))}
                {s.modes
                  .filter((x) => x !== 'career')
                  .map((x) => (
                    <span key={x} className="chip outline" style={{ color: modeOf(x).color }}>
                      {modeOf(x).label}
                    </span>
                  ))}
                {s.when && <span className="tiny muted">{formatWhen(s.when)}</span>}
              </div>
            </Link>
          ))}
        </>
      )}
    </div>
  )
}
