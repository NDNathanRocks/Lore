import { useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { Back, Empty } from '../components/ui'
import { toast } from '../lib/events'
import { useFacts, useProfile } from '../lib/hooks'
import { addFacts, deleteFact, updateFact, updateProfile } from '../lib/store'
import { timeAgo } from '../lib/text'
import { FACT_KINDS, type Fact, type FactKind } from '../lib/types'

const KIND_LABEL: Record<FactKind, string> = {
  value: 'Values',
  strength: 'Strengths',
  trait: 'Traits',
  like: 'Likes',
  dislike: 'Dislikes',
  goal: 'Goals',
  skill: 'Skills',
  proud: 'Proud of',
  quirk: 'Quirks',
  fact: 'Other facts',
}

export default function Me() {
  const profile = useProfile()
  const facts = useFacts()
  const [q, setQ] = useState('')
  const [newKind, setNewKind] = useState<FactKind>('like')
  const [newText, setNewText] = useState('')
  if (!profile || !facts) return null

  const needle = q.trim().toLowerCase()
  const shown = facts.filter((f) => !needle || f.text.toLowerCase().includes(needle))

  return (
    <div className="stack">
      <header className="row">
        <Back to="/" />
        <h1 style={{ fontSize: '1.6rem' }}>What I know about you</h1>
      </header>
      <p className="muted">
        Everything Lore has picked up, in one place. Edit anything that's off, delete anything you don't want kept. You're
        in charge.
      </p>

      <section className="card stack">
        <h2>Basics</h2>
        <label className="field">
          <span>Name</span>
          <input className="input" defaultValue={profile.name} onBlur={(e) => updateProfile({ name: e.target.value.trim() })} />
        </label>
        <label className="field">
          <span>Where you are</span>
          <input className="input" defaultValue={profile.stage} placeholder="e.g. New-grad software developer" onBlur={(e) => updateProfile({ stage: e.target.value.trim() || undefined })} />
        </label>
        <label className="field">
          <span>Working toward</span>
          <input className="input" defaultValue={profile.aim} placeholder="e.g. my first SWE role" onBlur={(e) => updateProfile({ aim: e.target.value.trim() || undefined })} />
        </label>
      </section>

      <form
        className="card stack-sm"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!newText.trim()) return
          const added = await addFacts([{ kind: newKind, text: newText.trim() }], 'manual')
          toast(added.length ? 'Added' : 'Already known')
          setNewText('')
        }}
      >
        <h2>Add something</h2>
        <div className="row">
          <select className="select" style={{ width: 'auto' }} value={newKind} onChange={(e) => setNewKind(e.target.value as FactKind)} aria-label="Kind">
            {FACT_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
          <input className="input grow" value={newText} onChange={(e) => setNewText(e.target.value)} placeholder="e.g. Rock climbing" aria-label="New fact" />
        </div>
        <button className="btn sm" style={{ alignSelf: 'flex-start' }} disabled={!newText.trim()}>
          Add
        </button>
      </form>

      {facts.length === 0 ? (
        <Empty title="Nothing captured yet" action={<Link className="btn sm" to="/capture">Talk to the biographer</Link>}>
          As you chat, Lore notes your likes, dislikes, values, goals and quirks here.
        </Empty>
      ) : (
        <>
          <input className="input" type="search" placeholder={`Search ${facts.length} facts`} aria-label="Search facts" value={q} onChange={(e) => setQ(e.target.value)} />
          {FACT_KINDS.map((k) => {
            const list = shown.filter((f) => f.kind === k)
            if (!list.length) return null
            return (
              <section key={k} className="card fact-group">
                <h3>
                  {KIND_LABEL[k]} <span className="muted tiny">{list.length}</span>
                </h3>
                {list.map((f) => (
                  <FactRow key={f.id} f={f} />
                ))}
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}

function FactRow({ f }: { f: Fact }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(f.text)
  const [kind, setKind] = useState<FactKind>(f.kind)
  if (editing)
    return (
      <form
        className="fact"
        onSubmit={async (e) => {
          e.preventDefault()
          await updateFact(f.id, { text: text.trim() || f.text, kind })
          setEditing(false)
        }}
      >
        <select className="select" style={{ width: 'auto', padding: '6px 8px' }} value={kind} onChange={(e) => setKind(e.target.value as FactKind)} aria-label="Kind">
          {FACT_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input className="input grow" value={text} onChange={(e) => setText(e.target.value)} autoFocus aria-label="Fact" style={{ padding: '6px 10px' }} />
        <button className="icon-btn" aria-label="Save">
          <Icon name="check" />
        </button>
      </form>
    )
  return (
    <div className="fact">
      <div className="text">
        <div>{f.text}</div>
        <div className="src" title={f.evidence}>
          from {f.source} · {timeAgo(f.createdAt)}
          {f.evidence && <> · “{f.evidence.slice(0, 60)}{f.evidence.length > 60 ? '…' : ''}”</>}
        </div>
      </div>
      <button className="icon-btn" aria-label={`Edit ${f.text}`} onClick={() => setEditing(true)}>
        <Icon name="edit" size={18} />
      </button>
      <button
        className="icon-btn"
        aria-label={`Delete ${f.text}`}
        onClick={async () => {
          await deleteFact(f.id)
          toast('Deleted')
        }}
      >
        <Icon name="trash" size={18} />
      </button>
    </div>
  )
}
