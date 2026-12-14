import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Back, Busy, By } from '../components/ui'
import { importText } from '../lib/ai/tasks'
import { competencyLabel } from '../lib/competencies'
import { toast } from '../lib/events'
import type { FactDraft, StoryDraft } from '../lib/heuristics'
import { useFacts, useProfile } from '../lib/hooks'
import { XP } from '../lib/level'
import { addFacts, award, createStory } from '../lib/store'

const KINDS = ['Resume', 'LinkedIn About', 'Performance review', 'Cover letter', 'Notes or anything else']

export default function ImportPage() {
  const profile = useProfile()
  const facts = useFacts()
  const nav = useNavigate()
  const [kind, setKind] = useState(KINDS[0])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ facts: FactDraft[]; stories: StoryDraft[]; by: 'ai' | 'rules' } | null>(null)
  const [pickF, setPickF] = useState<Set<number>>(new Set())
  const [pickS, setPickS] = useState<Set<number>>(new Set())

  if (!profile || !facts) return null

  const analyse = async () => {
    setBusy(true)
    const r = await importText(profile, facts, text, kind)
    setBusy(false)
    if (r.error) toast(`AI unavailable, used the offline coach. ${r.error}`, 'warn')
    setResult({ ...r.data, by: r.by })
    setPickF(new Set(r.data.facts.map((_, i) => i)))
    setPickS(new Set(r.data.stories.map((_, i) => i)))
  }

  const save = async () => {
    if (!result) return
    const fs = result.facts.filter((_, i) => pickF.has(i))
    const ss = result.stories.filter((_, i) => pickS.has(i))
    const added = await addFacts(fs, 'import')
    for (const s of ss) await createStory(s, 'import', true)
    await award(XP.import + ss.length * 10 + added.length * XP.fact, 'imported')
    toast(`Added ${ss.length} stories and ${added.length} facts.`)
    nav(ss.length ? '/stories' : '/me')
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    if (!/\.(txt|md|markdown|text|csv|json|html?)$/i.test(f.name) && !f.type.startsWith('text/')) {
      toast('Paste the text instead. For a PDF or Word file, open it, select all, copy and paste here.', 'warn')
      return
    }
    setText((await f.text()).slice(0, 40_000))
  }

  const toggle = (set: Set<number>, i: number, fn: (s: Set<number>) => void) => {
    const n = new Set(set)
    if (n.has(i)) n.delete(i)
    else n.add(i)
    fn(n)
  }

  return (
    <div className="stack">
      <header className="row">
        <Back />
        <h1 style={{ fontSize: '1.6rem' }}>Import</h1>
      </header>

      {!result ? (
        <>
          <p className="lede">
            Paste a resume, LinkedIn About section, performance review or old cover letter. Lore pulls out facts and
            draft stories, and you choose what to keep.
          </p>
          <div className="chips" role="radiogroup" aria-label="Document type">
            {KINDS.map((k) => (
              <button key={k} role="radio" aria-checked={kind === k} className={`chip ${kind === k ? 'on' : 'outline'}`} onClick={() => setKind(k)}>
                {k}
              </button>
            ))}
          </div>
          <textarea
            className="textarea"
            rows={12}
            aria-label="Text to import"
            placeholder={'e.g.\n• Built a React scheduling tool used by 3 clinics, cutting phone bookings 40%\n• Led a team of 4 in a 48-hour hackathon, won 2nd place'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="spread">
            <label className="btn ghost sm" style={{ cursor: 'pointer' }}>
              Choose a text file
              <input type="file" accept=".txt,.md,text/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            <span className="tiny muted">{text.length ? `${text.length.toLocaleString()} characters` : ''}</span>
          </div>
          <button className="btn primary block" disabled={text.trim().length < 20 || busy} onClick={analyse}>
            <Busy busy={busy}>Find my stories</Busy>
          </button>
        </>
      ) : (
        <>
          <div className="spread">
            <p className="lede">
              Found {result.stories.length} stories and {result.facts.length} facts. Untick anything that isn't right.
            </p>
            <By by={result.by} />
          </div>
          {result.stories.length > 0 && (
            <section className="stack-sm">
              <h2>Stories</h2>
              {result.stories.map((s, i) => (
                <label key={i} className="card flat row" style={{ alignItems: 'flex-start', cursor: 'pointer' }}>
                  <input type="checkbox" checked={pickS.has(i)} onChange={() => toggle(pickS, i, setPickS)} style={{ marginTop: 5, width: 18, height: 18 }} />
                  <div className="grow stack-sm">
                    <strong>{s.title}</strong>
                    <p className="small muted">{s.action}</p>
                    {s.result && <p className="small">→ {s.result}</p>}
                    <div className="chips">
                      {s.competencies.map((c) => (
                        <span key={c} className="chip">
                          {competencyLabel(c)}
                        </span>
                      ))}
                    </div>
                  </div>
                </label>
              ))}
            </section>
          )}
          {result.facts.length > 0 && (
            <section className="stack-sm">
              <h2>Facts</h2>
              <div className="card flat">
                {result.facts.map((f, i) => (
                  <label key={i} className="fact" style={{ cursor: 'pointer' }}>
                    <input type="checkbox" checked={pickF.has(i)} onChange={() => toggle(pickF, i, setPickF)} style={{ width: 18, height: 18 }} />
                    <span className="text">{f.text}</span>
                    <span className="chip">{f.kind}</span>
                  </label>
                ))}
              </div>
            </section>
          )}
          {result.stories.length + result.facts.length === 0 && (
            <p className="muted">
              Nothing obvious stood out. Try pasting bullet points that describe what you did, or add an AI key in Settings
              for smarter extraction.
            </p>
          )}
          <div className="row">
            <button className="btn ghost" onClick={() => setResult(null)}>
              Back
            </button>
            <button className="btn primary grow" onClick={save} disabled={pickF.size + pickS.size === 0}>
              Add {pickS.size + pickF.size} to my lore
            </button>
          </div>
          <p className="tiny muted">Imported stories start as drafts. Open each one to coach it and add proof.</p>
        </>
      )}
    </div>
  )
}
