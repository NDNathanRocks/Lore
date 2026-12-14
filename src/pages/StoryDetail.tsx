import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { Back, Busy, By, copyText, Empty, Pride, ScorePill, Sheet, VoiceTextarea } from '../components/ui'
import { coachStory, zoomStory } from '../lib/ai/tasks'
import { setDraft } from '../lib/capture'
import { COMPETENCIES, competencyLabel } from '../lib/competencies'
import { toast } from '../lib/events'
import { useProfile, useStory } from '../lib/hooks'
import { storyBasis } from '../lib/lint'
import { MODES, modeOf } from '../lib/modes'
import { useSpeaker } from '../lib/speech'
import { addMessage, deleteStory, updateStory } from '../lib/store'
import { formatWhen } from '../lib/text'
import type { Proof, Story } from '../lib/types'

type Zoom = 'hook' | 'short' | 'interview' | 'deep'

export default function StoryDetail() {
  const { id } = useParams()
  const story = useStory(id)
  const profile = useProfile()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const editing = params.get('edit') === '1'
  const [zoom, setZoom] = useState<Zoom>((modeOf(profile?.mode).zoom as Zoom) ?? 'hook')
  const [busyZoom, setBusyZoom] = useState(false)
  const [busyCoach, setBusyCoach] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const sp = useSpeaker(profile?.voiceName, profile?.speechRate)

  if (story === undefined || !profile) return null
  if (!story)
    return (
      <div className="stack">
        <Back to="/stories" />
        <Empty title="That story isn't here" action={<Link className="btn sm" to="/stories">Back to stories</Link>}>
          It may have been deleted.
        </Empty>
      </div>
    )

  const setEditing = (on: boolean) => setParams(on ? { edit: '1' } : {}, { replace: true })
  const zoomStale = story.zoom && story.zoom.basis !== storyBasis(story)
  const coachStale = story.coach?.by === 'ai' && story.coach.basis !== storyBasis(story)
  const empty = !story.action.trim() && !story.result.trim()

  const genZoom = async () => {
    setBusyZoom(true)
    const r = await zoomStory(profile, story)
    await updateStory(story.id, { zoom: r.data })
    setBusyZoom(false)
    if (r.error) toast(`AI unavailable, used the offline coach. ${r.error}`, 'warn')
  }
  const genCoach = async () => {
    setBusyCoach(true)
    const r = await coachStory(profile, story)
    await updateStory(story.id, { coach: r.data })
    setBusyCoach(false)
    if (r.error) toast(`AI unavailable, used the offline coach. ${r.error}`, 'warn')
  }
  const answerInChat = async (q: string) => {
    setDraft(story.id)
    await addMessage({ role: 'biographer', text: `About "${story.title}": ${q}` })
    nav('/capture')
  }

  const zoomText =
    zoom === 'hook' ? story.zoom?.hook : zoom === 'short' ? story.zoom?.short : zoom === 'interview' ? story.zoom?.interview : undefined

  if (editing) return <Editor story={story} onDone={() => setEditing(false)} />

  return (
    <div className="stack">
      <header className="spread">
        <Back to="/stories" />
        <div className="row" style={{ gap: 0 }}>
          <button className="icon-btn" aria-label="Edit story" onClick={() => setEditing(true)}>
            <Icon name="edit" />
          </button>
          <button className="icon-btn" aria-label="Delete story" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" />
          </button>
        </div>
      </header>

      <section className="stack-sm">
        <h1 style={{ fontSize: '1.75rem' }}>{story.title}</h1>
        <div className="row wrap" style={{ gap: 6 }}>
          <Pride n={story.pride} />
          {story.when && <span className="small muted">{formatWhen(story.when)}</span>}
          {story.competencies.map((c) => (
            <Link key={c} to={`/stories?c=${c}`} className="chip">
              {competencyLabel(c)}
            </Link>
          ))}
          {story.modes.map((m) => (
            <span key={m} className="chip outline" style={{ color: modeOf(m).color }}>
              {modeOf(m).label}
            </span>
          ))}
        </div>
      </section>

      {empty ? (
        <Empty title="This story is an empty draft" action={<button className="btn sm" onClick={() => setEditing(true)}>Fill it in</button>}>
          Add what you did and how it turned out. Or tell the biographer and it'll fill this in.
        </Empty>
      ) : (
        <>
          {/* Zoom levels */}
          <section className="card stack" aria-label="Tell it">
            <div className="zoom-tabs" role="tablist">
              {(
                [
                  ['hook', 'Hook', '10 sec'],
                  ['short', 'Short', '30 sec'],
                  ['interview', 'Interview', '2 min'],
                  ['deep', 'Deep dive', 'follow-ups'],
                ] as const
              ).map(([k, l, s]) => (
                <button key={k} role="tab" aria-selected={zoom === k} className={zoom === k ? 'on' : ''} onClick={() => setZoom(k)}>
                  {l}
                  <small>{s}</small>
                </button>
              ))}
            </div>
            {!story.zoom ? (
              <div className="stack-sm">
                <p className="muted">Get this story at every length: a 10-second hook, a 30-second version, a 2-minute interview answer, and the follow-ups to expect.</p>
                <button className="btn primary" onClick={genZoom} disabled={busyZoom}>
                  <Busy busy={busyZoom}>
                    <Icon name="wand" size={18} /> Shape it
                  </Busy>
                </button>
              </div>
            ) : zoom === 'deep' ? (
              <div className="stack">
                {story.zoom.followUps.map((f, i) => (
                  <div key={i} className="stack-sm">
                    <strong>{f.q}</strong>
                    <p className="muted">{f.a}</p>
                  </div>
                ))}
                {story.zoom.askBack && (
                  <div className="card tint small">
                    <strong>Then ask them:</strong> {story.zoom.askBack}
                  </div>
                )}
              </div>
            ) : (
              <p className="speech">{zoomText}</p>
            )}
            {story.zoom && (
              <div className="spread">
                <div className="row" style={{ gap: 4 }}>
                  {sp.supported && zoom !== 'deep' && (
                    <button className="btn soft sm" onClick={() => (sp.speaking ? sp.stop() : sp.speak(zoomText ?? ''))}>
                      <Icon name={sp.speaking ? 'stop' : 'speak'} size={16} /> {sp.speaking ? 'Stop' : 'Hear it'}
                    </button>
                  )}
                  {zoom !== 'deep' && (
                    <button className="btn ghost sm" onClick={async () => (await copyText(zoomText ?? '')) && toast('Copied')}>
                      <Icon name="copy" size={16} /> Copy
                    </button>
                  )}
                </div>
                <button className="link-btn small" onClick={genZoom} disabled={busyZoom}>
                  {busyZoom ? 'Rewriting…' : zoomStale ? 'Story changed. Refresh' : 'Refresh'}
                </button>
              </div>
            )}
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="tiny muted">Know the beats, not the words. It should sound like you, not a script.</span>
              {story.zoom && <By by={story.zoom.by ?? 'ai'} />}
            </div>
          </section>

          {/* STAR */}
          <section className="card stack" aria-labelledby="star-h">
            <div className="spread">
              <h2 id="star-h">STAR</h2>
              <button className="link-btn small" onClick={() => setEditing(true)}>
                Edit
              </button>
            </div>
            <div className="star-grid">
              <StarPart letter="S" label="Situation" text={story.situation} />
              <StarPart letter="T" label="Task" text={story.task} />
              <StarPart letter="A" label="Action" text={story.action} heavy />
              <StarPart letter="R" label="Result" text={story.result} heavy />
            </div>
            <div className="stack-sm">
              <h3>Proof</h3>
              {story.proof.length ? (
                <div className="chips">
                  {story.proof.map((p, i) =>
                    p.kind === 'link' && /^https?:\/\//.test(p.text) ? (
                      <a key={i} className="chip mint" href={p.text} target="_blank" rel="noreferrer">
                        🔗 {p.text.replace(/^https?:\/\//, '').slice(0, 40)}
                      </a>
                    ) : (
                      <span key={i} className={`chip ${p.kind === 'kudos' ? 'gold' : 'mint'}`}>
                        {p.kind === 'kudos' ? '“' : '#'} {p.text}
                      </span>
                    ),
                  )}
                </div>
              ) : (
                <p className="small muted">No proof yet. A number, a quote from someone, or a link makes this land much harder.</p>
              )}
            </div>
          </section>
        </>
      )}

      {/* Coach */}
      <section className="card stack" aria-labelledby="coach-h">
        <div className="spread">
          <div className="row">
            <h2 id="coach-h">Coach</h2>
            {story.coach && <By by={story.coach.by} />}
          </div>
          <ScorePill score={story.coach?.overall ?? 0} />
        </div>
        <div className="stack-sm">
          {story.coach?.checks.map((c) => (
            <div key={c.id} className={`check ${c.score >= 0.75 ? '' : c.score >= 0.45 ? 'mid' : 'low'}`}>
              <span className="dot">{c.score >= 0.75 ? '✓' : c.score >= 0.45 ? '~' : '!'}</span>
              <div>
                <strong>{c.label}.</strong> <span className="muted">{c.note}</span>
              </div>
            </div>
          ))}
        </div>
        {story.coach?.by === 'ai' && story.coach.tips.length > 0 && (
          <div className="stack-sm">
            <h3>Tips {coachStale && <span className="tiny muted">(from an earlier version)</span>}</h3>
            <ul className="kbd-list">
              {story.coach.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        )}
        {story.coach?.questions && story.coach.questions.length > 0 && (
          <div className="stack-sm">
            <h3>Make it stronger</h3>
            {story.coach.questions.map((q) => (
              <button key={q} className="option" onClick={() => answerInChat(q)}>
                <Icon name="chat" size={18} />
                <span className="grow">{q}</span>
              </button>
            ))}
            <p className="tiny muted">Tap a question to answer it with the biographer. It updates this story.</p>
          </div>
        )}
        {story.coach?.rewrite && (
          <RewriteSuggestion story={story} />
        )}
        <div className="row wrap">
          <button className="btn soft sm" onClick={genCoach} disabled={busyCoach || empty}>
            <Busy busy={busyCoach}>
              <Icon name="wand" size={16} /> {story.coach?.by === 'ai' ? 'Coach again' : 'Deeper AI coaching'}
            </Busy>
          </button>
          {story.status === 'draft' ? (
            <button className="btn sm" onClick={() => updateStory(story.id, { status: 'ready' })} disabled={empty}>
              <Icon name="check" size={16} /> Mark ready to tell
            </button>
          ) : (
            <button className="btn ghost sm" onClick={() => updateStory(story.id, { status: 'draft' })}>
              Back to draft
            </button>
          )}
        </div>
      </section>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} label="Delete story">
        <div className="stack">
          <h2>Delete "{story.title}"?</h2>
          <p className="muted">This removes the story and its flashcards. You can't undo it.</p>
          <div className="row">
            <button className="btn ghost grow" onClick={() => setConfirmDelete(false)}>
              Keep it
            </button>
            <button
              className="btn danger grow"
              onClick={async () => {
                await deleteStory(story.id)
                toast('Story deleted')
                nav('/stories', { replace: true })
              }}
            >
              Delete story
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

function StarPart({ letter, label, text, heavy }: { letter: string; label: string; text: string; heavy?: boolean }) {
  return (
    <div className={`star-part ${heavy ? 'heavy' : ''}`}>
      <span className="star-letter" aria-hidden>
        {letter}
      </span>
      <div>
        <div className="label">{label}</div>
        <p style={{ whiteSpace: 'pre-wrap' }} className={text ? '' : 'muted small'}>
          {text || 'Not filled in yet.'}
        </p>
      </div>
    </div>
  )
}

function RewriteSuggestion({ story }: { story: Story }) {
  const [open, setOpen] = useState(false)
  const r = story.coach!.rewrite!
  const different = r.action !== story.action || r.result !== story.result || r.situation !== story.situation
  if (!different) return null
  return (
    <div className="card tint stack-sm">
      <div className="spread">
        <h3>Suggested tighter version</h3>
        <button className="link-btn small" onClick={() => setOpen(!open)}>
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      {open && (
        <>
          <div className="star-grid small">
            <StarPart letter="S" label="Situation" text={r.situation} />
            <StarPart letter="T" label="Task" text={r.task} />
            <StarPart letter="A" label="Action" text={r.action} heavy />
            <StarPart letter="R" label="Result" text={r.result} heavy />
          </div>
          {/\[number\?\]/.test(r.result + r.action) && <p className="tiny muted">Replace [number?] with a real figure before you use it.</p>}
          <button
            className="btn primary sm"
            style={{ alignSelf: 'flex-start' }}
            onClick={async () => {
              await updateStory(story.id, { situation: r.situation, task: r.task, action: r.action, result: r.result })
              toast('Rewrite applied. Edit anything that doesn’t sound like you.')
            }}
          >
            Use this version
          </button>
        </>
      )}
    </div>
  )
}

/* --------------------------------- Editor --------------------------------- */

function Editor({ story, onDone }: { story: Story; onDone: () => void }) {
  const [s, setS] = useState<Story>(story)
  const [proofText, setProofText] = useState('')
  const [proofKind, setProofKind] = useState<Proof['kind']>('number')
  useEffect(() => {
    setS(story)
  }, [story.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Story>(k: K, v: Story[K]) => setS((x) => ({ ...x, [k]: v }))
  const toggle = (k: 'competencies' | 'modes', v: string) =>
    set(k, s[k].includes(v) ? s[k].filter((x) => x !== v) : [...s[k], v])

  const save = async () => {
    await updateStory(story.id, {
      title: s.title.trim() || 'Untitled story',
      situation: s.situation,
      task: s.task,
      action: s.action,
      result: s.result,
      competencies: s.competencies,
      modes: s.modes,
      pride: s.pride,
      impact: s.impact,
      proof: s.proof,
      when: s.when || undefined,
    })
    toast('Saved')
    onDone()
  }

  const addProof = () => {
    if (!proofText.trim()) return
    set('proof', [...s.proof, { kind: /^https?:\/\//.test(proofText.trim()) ? 'link' : proofKind, text: proofText.trim() }])
    setProofText('')
  }

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <header className="spread">
        <button type="button" className="btn ghost sm" onClick={onDone}>
          Cancel
        </button>
        <h2>Edit story</h2>
        <button className="btn primary sm">Save</button>
      </header>
      <label className="field">
        <span>Title</span>
        <input className="input" value={s.title} onChange={(e) => set('title', e.target.value)} placeholder="Short and active, e.g. Cut CI time from 20 to 6 min" />
      </label>
      <div className="field">
        <span>Situation</span>
        <span className="hint">One line of context.</span>
        <VoiceTextarea label="Situation" value={s.situation} onChange={(v) => set('situation', v)} rows={2} />
      </div>
      <div className="field">
        <span>Task</span>
        <span className="hint">One line: what were you responsible for?</span>
        <VoiceTextarea label="Task" value={s.task} onChange={(v) => set('task', v)} rows={2} />
      </div>
      <div className="field">
        <span>Action</span>
        <span className="hint">The heart of it. What did *you* do? Decisions, trade-offs, steps. Say "I".</span>
        <VoiceTextarea label="Action" value={s.action} onChange={(v) => set('action', v)} rows={6} />
      </div>
      <div className="field">
        <span>Result</span>
        <span className="hint">What changed? Put a number on it if you can.</span>
        <VoiceTextarea label="Result" value={s.result} onChange={(v) => set('result', v)} rows={3} />
      </div>

      <div className="field">
        <span>Proof</span>
        <div className="chips">
          {s.proof.map((p, i) => (
            <button type="button" key={i} className="chip mint" onClick={() => set('proof', s.proof.filter((_, j) => j !== i))} aria-label={`Remove proof ${p.text}`}>
              {p.text} ✕
            </button>
          ))}
        </div>
        <div className="row">
          <select className="select" style={{ width: 'auto' }} value={proofKind} onChange={(e) => setProofKind(e.target.value as Proof['kind'])} aria-label="Proof type">
            <option value="number">Number</option>
            <option value="kudos">Kudos / quote</option>
            <option value="link">Link</option>
          </select>
          <input
            className="input grow"
            value={proofText}
            onChange={(e) => setProofText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addProof()
              }
            }}
            placeholder="e.g. 40% fewer calls"
            aria-label="Proof"
          />
          <button type="button" className="btn soft sm" onClick={addProof}>
            Add
          </button>
        </div>
      </div>

      <div className="field">
        <span>Competencies</span>
        <div className="chips">
          {COMPETENCIES.map((c) => (
            <button type="button" key={c.id} className={`chip ${s.competencies.includes(c.id) ? 'on' : 'outline'}`} aria-pressed={s.competencies.includes(c.id)} onClick={() => toggle('competencies', c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Modes</span>
        <span className="hint">Where would you tell this?</span>
        <div className="chips">
          {MODES.map((m) => (
            <button
              type="button"
              key={m.id}
              className={`chip ${s.modes.includes(m.id) ? 'on' : 'outline'}`}
              style={s.modes.includes(m.id) ? { background: m.color, color: m.ink } : undefined}
              aria-pressed={s.modes.includes(m.id)}
              onClick={() => toggle('modes', m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <div className="row wrap" style={{ gap: 16 }}>
        <label className="field grow">
          <span>When</span>
          <input className="input" type="month" value={s.when && s.when.length === 7 ? s.when : s.when ? `${s.when}-06` : ''} onChange={(e) => set('when', e.target.value)} />
        </label>
        <Rating label="Pride" value={s.pride} onChange={(v) => set('pride', v)} />
        <Rating label="Impact" value={s.impact} onChange={(v) => set('impact', v)} />
      </div>
      <button className="btn primary block">Save story</button>
    </form>
  )
}

function Rating({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="row" style={{ gap: 2 }} role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={value === n}
            aria-label={`${label} ${n}`}
            onClick={() => onChange(n)}
            style={{ background: 'none', border: 0, fontSize: '1.4rem', cursor: 'pointer', color: n <= value ? 'var(--gold)' : 'var(--line-2)', padding: 2 }}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  )
}
