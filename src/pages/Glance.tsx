// Quick glance: the last thing you look at before walking into a room.
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { storyStrength } from '../lib/heuristics'
import { useFacts, usePreps, useProfile, useStories } from '../lib/hooks'
import { modeOf } from '../lib/modes'
import { firstSentenceOf } from '../lib/text'

export default function Glance() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const profile = useProfile()
  const stories = useStories()
  const facts = useFacts()
  const preps = usePreps()
  const [affirmed, setAffirmed] = useState(false)
  if (!profile || !stories || !facts || !preps) return null

  const prep = preps.find((p) => p.id === params.get('prep'))
  const mode = modeOf(profile.mode)
  const picks = prep
    ? prep.picks.map((p) => stories.find((s) => s.id === p.storyId)).filter((s) => !!s)
    : [...stories].sort((a, b) => storyStrength(b) - storyStrength(a)).slice(0, 5)
  const values = facts.filter((f) => f.kind === 'value').map((f) => f.text)

  return (
    <div className="glance">
      <div className="app no-nav stack" style={{ paddingTop: 'calc(var(--safe-t) + 16px)' }}>
        <header className="spread">
          <div>
            <p className="muted small">Quick glance{prep ? ` · ${prep.role || 'interview'}` : ''}</p>
            <h1 style={{ color: '#fff' }}>You've got this.</h1>
          </div>
          <button className="icon-btn" style={{ color: '#fff' }} aria-label="Close" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}>
            <Icon name="close" />
          </button>
        </header>

        {values.length > 0 && !affirmed && (
          <section className="card stack-sm">
            <p className="small muted">60-second reset</p>
            <p>Pick one value and think of one time this week you lived it.</p>
            <div className="chips">
              {values.slice(0, 6).map((v) => (
                <button key={v} className="chip gold" onClick={() => setAffirmed(true)}>
                  {v}
                </button>
              ))}
            </div>
          </section>
        )}

        {prep?.pitch && (
          <section className="card stack-sm">
            <p className="small muted">Tell me about yourself</p>
            <p className="glance-hook">{prep.pitch}</p>
          </section>
        )}

        {picks.length === 0 && <p className="muted">Add a few stories and they'll show up here, boiled down to hooks and numbers.</p>}
        {picks.map((s) => {
          const num = s.proof.find((p) => p.kind === 'number')?.text
          return (
            <section key={s.id} className="card stack-sm">
              <p className="small muted">{s.title}</p>
              <p className="glance-hook">{s.zoom?.hook || firstSentenceOf(s.action)}</p>
              {num && <p className="glance-num">{num}</p>}
            </section>
          )
        })}

        <section className="card stack-sm" style={{ borderColor: 'rgba(242,179,61,.4)' }}>
          <p className="small" style={{ color: 'var(--gold)', fontWeight: 700 }}>
            Remember
          </p>
          <ul className="kbd-list small">
            <li>People like you more than you think after a first conversation. That's measured, not a pep talk.</li>
            <li>Keep setup short. Spend your time on what you did and what changed.</li>
            <li>Say "I". Back it with a number.</li>
            <li>{mode.askBack ? 'Ask a question back, then a follow-up on their answer.' : 'Breathe. You have done hard things before.'}</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
