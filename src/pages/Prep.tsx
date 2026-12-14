import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Icon } from '../components/Icon'
import { Back, Busy, By, copyText, Empty } from '../components/ui'
import { prepForJob } from '../lib/ai/tasks'
import { competencyLabel } from '../lib/competencies'
import { db, uid } from '../lib/db'
import { toast } from '../lib/events'
import { useFacts, usePreps, useProfile, useStories } from '../lib/hooks'
import { XP } from '../lib/level'
import { award } from '../lib/store'
import { firstSentenceOf, timeAgo } from '../lib/text'
import type { PrepSheet, Story } from '../lib/types'

export default function Prep() {
  const profile = useProfile()
  const facts = useFacts()
  const stories = useStories()
  const preps = usePreps()
  const nav = useNavigate()
  const [jd, setJd] = useState('')
  const [busy, setBusy] = useState(false)
  if (!profile || !facts || !stories || !preps) return null

  const make = async () => {
    setBusy(true)
    const r = await prepForJob(profile, facts, stories, jd)
    const sheet: PrepSheet = { ...r.data, id: uid(), jd, createdAt: Date.now() }
    await db.preps.add(sheet)
    await award(XP.prep, 'prep sheet')
    setBusy(false)
    if (r.error) toast(`AI unavailable, used the offline coach. ${r.error}`, 'warn')
    nav(`/prep/${sheet.id}`)
  }

  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <h1>Interview prep</h1>
          <p className="muted small">Paste a job description. Get your best stories mapped to it on one page.</p>
        </div>
      </header>
      <textarea className="textarea" rows={9} aria-label="Job description" placeholder="Paste the full job description here…" value={jd} onChange={(e) => setJd(e.target.value)} />
      {stories.length < 3 && (
        <p className="small muted">
          Tip: you have {stories.length} {stories.length === 1 ? 'story' : 'stories'}. Prep is much better with 6 or more.{' '}
          <Link to="/import">Import your resume</Link> to fill the bank fast.
        </p>
      )}
      <button className="btn primary block" disabled={jd.trim().length < 80 || busy} onClick={make}>
        <Busy busy={busy}>
          <Icon name="target" size={18} /> Build my cheat sheet
        </Busy>
      </button>
      {jd.trim().length > 0 && jd.trim().length < 80 && <p className="tiny muted">Paste a bit more of the description so the match is meaningful.</p>}

      <div className="section-title">
        <h2>Saved sheets</h2>
      </div>
      {preps.length === 0 ? (
        <Empty title="No prep sheets yet">Your sheets are saved here so you can pull one up right before the interview.</Empty>
      ) : (
        preps.map((p) => (
          <Link key={p.id} to={`/prep/${p.id}`} className="card card-link spread">
            <div className="grow">
              <strong>{p.role || 'Untitled role'}</strong>
              {p.company && <span className="muted"> at {p.company}</span>}
              <p className="tiny muted">
                {p.picks.length} stories · {p.gaps.length} gaps · {timeAgo(p.createdAt)}
              </p>
            </div>
            <Icon name="send" size={18} />
          </Link>
        ))
      )}
    </div>
  )
}

export function sheetAsText(p: PrepSheet, byId: Map<string, Story>) {
  const lines = [`${p.role || 'Role'}${p.company ? ` at ${p.company}` : ''}: cheat sheet`, '']
  if (p.pitch) lines.push('TELL ME ABOUT YOURSELF', p.pitch, '')
  lines.push('MY STORIES')
  p.picks.forEach((pick) => {
    const s = byId.get(pick.storyId)
    if (!s) return
    lines.push(`- ${s.title}: ${pick.angle}`)
    const hook = s.zoom?.hook || firstSentenceOf(s.action)
    if (hook) lines.push(`  Hook: ${hook}`)
    const num = s.proof.find((x) => x.kind === 'number')?.text
    if (num) lines.push(`  Number: ${num}`)
  })
  if (p.gaps.length) lines.push('', 'PREPARE FOR', ...p.gaps.map((g) => `- ${g}`))
  if (p.askThem.length) lines.push('', 'ASK THEM', ...p.askThem.map((g) => `- ${g}`))
  return lines.join('\n')
}

export function PrepView() {
  const { id } = useParams()
  const stories = useStories()
  const preps = usePreps()
  const nav = useNavigate()
  if (!stories || !preps) return null
  const p = preps.find((x) => x.id === id)
  if (!p)
    return (
      <div className="stack">
        <Back to="/prep" />
        <Empty title="That sheet isn't here">It may have been deleted.</Empty>
      </div>
    )
  const byId = new Map(stories.map((s) => [s.id, s]))

  return (
    <div className="stack">
      <header className="spread">
        <Back to="/prep" />
        <div className="row" style={{ gap: 0 }}>
          <button className="icon-btn" aria-label="Copy cheat sheet" onClick={async () => (await copyText(sheetAsText(p, byId))) && toast('Cheat sheet copied')}>
            <Icon name="copy" />
          </button>
          <button
            className="icon-btn"
            aria-label="Delete sheet"
            onClick={async () => {
              if (!confirm('Delete this prep sheet?')) return
              await db.preps.delete(p.id)
              nav('/prep', { replace: true })
            }}
          >
            <Icon name="trash" />
          </button>
        </div>
      </header>
      <section className="stack-sm">
        <div className="spread">
          <h1 style={{ fontSize: '1.7rem' }}>{p.role || 'Your cheat sheet'}</h1>
          <By by={p.by} />
        </div>
        {p.company && <p className="lede">at {p.company}</p>}
        <div className="chips">
          {p.competencies.map((c) => (
            <span key={c} className="chip">
              {competencyLabel(c)}
            </span>
          ))}
          {p.values.map((v) => (
            <span key={v} className="chip gold">
              {v}
            </span>
          ))}
        </div>
      </section>

      {p.pitch && (
        <section className="card tint stack-sm">
          <h3>"Tell me about yourself"</h3>
          <p>{p.pitch}</p>
        </section>
      )}

      <section className="stack-sm">
        <h2>Your stories for this role</h2>
        {p.picks.length === 0 && <p className="muted">No matching stories yet. Start with the gaps below.</p>}
        {p.picks.map((pick) => {
          const s = byId.get(pick.storyId)
          if (!s) return null
          const num = s.proof.find((x) => x.kind === 'number')?.text
          return (
            <Link key={pick.storyId} to={`/stories/${s.id}`} className="card card-link stack-sm">
              <strong>{s.title}</strong>
              <p className="small">
                <b>Angle:</b> {pick.angle}
              </p>
              <p className="small muted">{pick.why}</p>
              {(s.zoom?.hook || num) && (
                <p className="small" style={{ borderLeft: '3px solid var(--gold)', paddingLeft: 10 }}>
                  {s.zoom?.hook}
                  {num && <span style={{ display: 'block', fontWeight: 700 }}>{num}</span>}
                </p>
              )}
            </Link>
          )
        })}
      </section>

      {p.gaps.length > 0 && (
        <section className="card stack-sm" style={{ borderLeft: '4px solid var(--rose)' }}>
          <h2>Prepare for</h2>
          <ul className="kbd-list">
            {p.gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <Link to="/capture" className="btn ghost sm" style={{ alignSelf: 'flex-start' }}>
            Fill a gap with the biographer
          </Link>
        </section>
      )}

      {p.askThem.length > 0 && (
        <section className="card stack-sm">
          <h2>Ask them</h2>
          <ul className="kbd-list">
            {p.askThem.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <p className="tiny muted">Asking good follow-up questions makes interviewers like you more. Listen, then dig into their answer.</p>
        </section>
      )}

      <div className="row">
        <Link to={`/glance?prep=${p.id}`} className="btn ghost grow">
          <Icon name="eye" size={16} /> Quick glance
        </Link>
        <Link to="/practice/mock" className="btn primary grow">
          Practise
        </Link>
      </div>
    </div>
  )
}
