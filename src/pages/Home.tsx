import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { CountUp } from '../components/Celebrations'
import { Sigil } from '../components/Sigil'
import { Busy, By, copyText, Empty, Pride, VoiceTextarea } from '../components/ui'
import { capture } from '../lib/capture'
import { COMPETENCIES, competencyLabel } from '../lib/competencies'
import { toast } from '../lib/events'
import { offlinePortrait, storyStrength, topCompetencies } from '../lib/heuristics'
import { useFacts, usePractice, useProfile, useReflections, useStories } from '../lib/hooks'
import { levelProgress, levelTitle, liveStreak } from '../lib/level'
import { MODES, modeOf } from '../lib/modes'
import { dayKey, promptForDay } from '../lib/prompts'
import { play } from '../lib/sound'
import { useSpeaker } from '../lib/speech'
import { updateProfile } from '../lib/store'
import { firstSentenceOf, plural } from '../lib/text'
import type { Fact, FactKind, PracticeLog, Profile, Story } from '../lib/types'

export default function Home() {
  const profile = useProfile()
  const facts = useFacts()
  const stories = useStories()
  const reflections = useReflections()
  const practice = usePractice()
  const [busyPortrait, setBusyPortrait] = useState(false)
  const [spins, setSpins] = useState(0)

  // Keep an offline portrait fresh automatically; AI portrait is on request (or when lots changed).
  const basis = String((stories?.length ?? 0) + (facts?.length ?? 0))
  useEffect(() => {
    if (!profile || !facts || !stories) return
    const p = profile.portrait
    if (!p || (p.by === 'rules' && p.basis !== basis)) {
      void updateProfile({ portrait: offlinePortrait(profile, facts, stories) })
    }
  }, [profile, facts, stories, basis])

  if (!profile || !facts || !stories || !reflections || !practice) return null

  const lp = levelProgress(profile.xp)
  const mode = modeOf(profile.mode)
  const streak = liveStreak(profile)
  const p = profile.portrait
  const stale = p && p.by === 'ai' && Number(basis) - Number(p.basis) >= 3

  const rewrite = async () => {
    setBusyPortrait(true)
    const { portrait } = await import('../lib/ai/tasks')
    const r = await portrait(profile, facts, stories)
    await updateProfile({ portrait: r.data })
    setBusyPortrait(false)
    if (r.error) toast(`AI unavailable, used the offline coach. ${r.error}`, 'warn')
    else if (r.by === 'rules') toast('Add an AI key in Settings for a richer life story.', 'info', { label: 'Settings', href: '/settings' })
  }

  return (
    <div className="stack">
      <header className="spread">
        <p className="muted small">{greeting()}{profile.name ? `, ${profile.name}` : ''}</p>
        <div className="row" style={{ gap: 0 }}>
          <Link className="icon-btn" to="/me" aria-label="What I know about you">
            <Icon name="user" />
          </Link>
          <Link className="icon-btn" to="/settings" aria-label="Settings">
            <Icon name="settings" />
          </Link>
        </div>
      </header>

      {/* Character sheet hero */}
      <section className="hero" aria-label="Your character">
        <div className="hero-top">
          <button
            type="button"
            data-sound="own"
            className="sigil-wrap sigil-reveal sigil-btn"
            aria-label="Your sigil. It grows a petal for every story."
            onClick={() => {
              play('sigil')
              setSpins((n) => n + 1)
            }}
          >
            <span key={spins} className={spins ? 'sigil-spin' : undefined} style={{ display: 'block' }}>
              <Sigil seed={profile.name || 'lore'} stories={stories.length} level={lp.level} color={mode.color} progress={lp.pct} />
            </span>
          </button>
          <div className="grow">
            <div className="name">{profile.name || 'You'} · Level {lp.level}</div>
            <div className="archetype">{p?.archetype ?? 'The Unwritten'}</div>
            <div className="tiny" style={{ color: 'rgba(243,241,251,.65)', marginTop: 4 }}>
              {levelTitle(lp.level)}
            </div>
          </div>
        </div>
        {p?.headline && <p className="headline">{p.headline}</p>}
        <div className="xpbar" aria-label={`${lp.into} of ${lp.span} XP to level ${lp.level + 1}`}>
          <i style={{ width: `${Math.round(lp.pct * 100)}%` }} />
        </div>
        <div className="hero-stats">
          <span className="hero-stat">
            <Icon name="flame" size={16} /> <b><CountUp value={streak} /></b> day streak
          </span>
          <span className="hero-stat">
            <b><CountUp value={stories.length} /></b> {stories.length === 1 ? 'story' : 'stories'}
          </span>
          <span className="hero-stat">
            <b><CountUp value={facts.length} /></b> things known
          </span>
          <span className="hero-stat">
            <b><CountUp value={profile.xp} /></b> XP
          </span>
        </div>
      </section>

      <ModeSwitcher current={profile.mode} />

      <DailyPrompt reflectedToday={reflections.some((r) => r.day === dayKey())} skip={profile.promptSkip?.day === dayKey() ? profile.promptSkip.n : 0} />

      <ModePanel profile={profile} facts={facts} stories={stories} />

      {/* Life story */}
      <section className="card stack-sm" aria-labelledby="life-h">
        <div className="spread">
          <h2 id="life-h">My story so far</h2>
          {p && <By by={p.by} />}
        </div>
        <LifeStory text={p?.lifeStory ?? ''} voice={profile.voiceName} rate={profile.speechRate} />
        <div className="row wrap" style={{ marginTop: 6 }}>
          <button className="btn soft sm" onClick={rewrite} disabled={busyPortrait}>
            <Busy busy={busyPortrait}>
              <Icon name="wand" size={16} /> {p?.by === 'ai' ? (stale ? 'Update with new stories' : 'Rewrite') : 'Write it with AI'}
            </Busy>
          </button>
        </div>
      </section>

      <Strengths profile={profile} stories={stories} />
      <ProudOf stories={stories} />
      <Coverage stories={stories} />
      <AboutMe facts={facts} />
      <WeekRecap stories={stories} facts={facts} practice={practice} />

      <p className="tiny muted" style={{ textAlign: 'center', marginTop: 8 }}>
        <Link to="/research">Why Lore works this way</Link> · <Link to="/me">See and edit everything Lore knows</Link>
      </p>
    </div>
  )
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function LifeStory({ text, voice, rate }: { text: string; voice?: string; rate?: number }) {
  const sp = useSpeaker(voice, rate)
  if (!text) return <p className="muted">Your story appears here as you capture things.</p>
  return (
    <div className="stack-sm">
      <p style={{ fontSize: '1.02rem', lineHeight: 1.6 }}>{text}</p>
      {sp.supported && (
        <button className="link-btn small" onClick={() => (sp.speaking ? sp.stop() : sp.speak(text))} style={{ alignSelf: 'flex-start' }}>
          {sp.speaking ? 'Stop reading' : 'Read it to me'}
        </button>
      )}
    </div>
  )
}

function ModeSwitcher({ current }: { current: string }) {
  return (
    <div className="modes" role="radiogroup" aria-label="Mode">
      {MODES.map((m) => (
        <button
          key={m.id}
          role="radio"
          aria-checked={current === m.id}
          data-sound="own"
          className={`mode-pill ${current === m.id ? 'on' : ''}`}
          style={{ ['--c' as string]: m.color, ['--ci' as string]: m.ink }}
          onClick={() => {
            if (current !== m.id) play('toggle')
            void updateProfile({ mode: m.id })
          }}
        >
          <i /> {m.label}
        </button>
      ))}
    </div>
  )
}

function DailyPrompt({ reflectedToday, skip }: { reflectedToday: boolean; skip: number }) {
  const prompt = promptForDay(new Date(), skip)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState<string | null>(null)

  const save = async () => {
    if (!text.trim()) return
    setBusy(true)
    try {
      const r = await capture(text, { reflection: { promptId: prompt.id, prompt: prompt.text } })
      setReply(r.reply)
      setText('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card gold stack-sm" aria-labelledby="prompt-h">
      <div className="spread">
        <span className="small" style={{ fontWeight: 700, color: '#7a5400' }}>
          {reflectedToday ? 'Done for today. Another?' : "Today's reflection"}
        </span>
        <button className="link-btn small" onClick={() => updateProfile({ promptSkip: { day: dayKey(), n: skip + 1 } })}>
          Different question
        </button>
      </div>
      <h2 id="prompt-h" style={{ fontSize: '1.25rem' }}>
        {prompt.text}
      </h2>
      <p className="small" style={{ color: '#7a5400' }}>{prompt.hint}</p>
      {reply ? (
        <div className="stack-sm">
          <div className="bubble bio" style={{ maxWidth: '100%' }}>{reply}</div>
          <div className="row">
            <Link className="btn sm" to="/capture">
              Keep talking
            </Link>
            <button className="btn ghost sm" onClick={() => setReply(null)}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <>
          <VoiceTextarea label="Your reflection" value={text} onChange={setText} rows={3} placeholder="A sentence or two is plenty." />
          <button className="btn block" onClick={save} disabled={!text.trim() || busy}>
            <Busy busy={busy}>Save reflection</Busy>
          </button>
        </>
      )}
    </section>
  )
}

function ModePanel({ profile, facts, stories }: { profile: Profile; facts: Fact[]; stories: Story[] }) {
  const mode = modeOf(profile.mode)
  const [busy, setBusy] = useState(false)
  const cached = profile.intros?.[mode.id]

  const top = useMemo(
    () =>
      stories
        .filter((s) => s.modes.includes(mode.id) || s.competencies.some((c) => mode.competencies.includes(c)))
        .sort((a, b) => storyStrength(b) - storyStrength(a))
        .slice(0, 3),
    [stories, mode],
  )
  const surfaced = facts.filter((f) => mode.surfaces.includes(f.kind)).slice(-8)

  const gen = async () => {
    setBusy(true)
    const { introFor } = await import('../lib/ai/tasks')
    const r = await introFor(profile, facts, stories, mode.id)
    await updateProfile({ intros: { ...(profile.intros ?? {}), [mode.id]: { ...r.data, by: r.by, at: Date.now() } } })
    setBusy(false)
    if (r.error) toast(`AI unavailable, used the offline coach. ${r.error}`, 'warn')
  }

  return (
    <section className="card stack" aria-labelledby="mode-h" style={{ borderTop: `4px solid ${mode.color}` }}>
      <div className="stack-sm">
        <div className="spread">
          <h2 id="mode-h">{mode.label} mode</h2>
          {cached && <By by={cached.by} />}
        </div>
        <p className="muted small">{mode.blurb}</p>
      </div>

      <div className="stack-sm">
        <h3>"So what do you do?"</h3>
        {cached ? (
          <>
            <p style={{ fontSize: '1.02rem' }}>{cached.intro}</p>
            <div className="row">
              <button className="link-btn small" onClick={async () => (await copyText(cached.intro)) && toast('Copied')}>
                Copy
              </button>
              <button className="link-btn small" onClick={gen} disabled={busy}>
                {busy ? 'Writing…' : 'Try another'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted small">{mode.introGuide}</p>
            <button className="btn mode sm" onClick={gen} disabled={busy} style={{ alignSelf: 'flex-start' }}>
              <Busy busy={busy}>Write my {mode.label.toLowerCase()} intro</Busy>
            </button>
          </>
        )}
      </div>

      {surfaced.length > 0 && (
        <div className="stack-sm">
          <h3>Lead with</h3>
          <div className="chips">
            {surfaced.map((f) => (
              <span key={f.id} className="chip">
                {f.text}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="stack-sm">
        <h3>Stories for this room</h3>
        {top.length ? (
          top.map((s) => (
            <Link key={s.id} to={`/stories/${s.id}`} className="card flat card-link" style={{ padding: 14 }}>
              <div style={{ fontWeight: 650 }}>{s.title}</div>
              {(s.zoom?.hook || s.action) && <p className="small muted" style={{ marginTop: 2 }}>{s.zoom?.hook || firstSentenceOf(s.action)}</p>}
              {mode.askBack && s.zoom?.askBack && (
                <p className="small" style={{ marginTop: 6, color: mode.color, fontWeight: 600 }}>
                  Then ask: {s.zoom.askBack}
                </p>
              )}
            </Link>
          ))
        ) : (
          <p className="muted small">No stories tagged for {mode.label.toLowerCase()} yet. Tell the biographer about something that happened.</p>
        )}
      </div>

      <div className="stack-sm">
        <h3>Conversation starters</h3>
        <ul className="kbd-list small">
          {(cached?.starters?.length ? cached.starters : mode.starters).slice(0, 4).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="tiny muted">Follow-up questions make people like you more. Ask one, then ask about their answer.</p>
      </div>
      {mode.id === 'career' && (
        <Link to="/glance" className="btn ghost sm" style={{ alignSelf: 'flex-start' }}>
          <Icon name="eye" size={16} /> Quick glance before a room
        </Link>
      )}
    </section>
  )
}

function Strengths({ profile, stories }: { profile: Profile; stories: Story[] }) {
  const fromPortrait = profile.portrait?.strengths?.filter((s) => s.evidence.length) ?? []
  const list = fromPortrait.length
    ? fromPortrait.map((s) => ({ name: s.name, n: s.evidence.length }))
    : topCompetencies(stories)
        .slice(0, 5)
        .map((t) => ({ name: competencyLabel(t.id), n: t.stories.length }))
  const max = Math.max(3, ...list.map((l) => l.n))
  return (
    <section className="card stack-sm" aria-labelledby="str-h">
      <h2 id="str-h">Strengths</h2>
      {list.length ? (
        <>
          <p className="tiny muted">Bar length is how many of your stories back it up.</p>
          {list.map((s) => (
            <div key={s.name} className="bar-row">
              <span>{s.name}</span>
              <div className="bar mint">
                <i style={{ width: `${(s.n / max) * 100}%` }} />
              </div>
              <span className="tiny muted">{plural(s.n, 'story', 'stories')}</span>
            </div>
          ))}
        </>
      ) : (
        <p className="muted small">Strengths show up once you have a few stories. Each one is backed by evidence, not adjectives.</p>
      )}
    </section>
  )
}

function ProudOf({ stories }: { stories: Story[] }) {
  const top = [...stories].sort((a, b) => b.pride * 2 + b.impact - (a.pride * 2 + a.impact)).slice(0, 5)
  return (
    <section className="card stack-sm" aria-labelledby="proud-h">
      <div className="spread">
        <h2 id="proud-h">Proud of</h2>
        {stories.length > 5 && (
          <Link to="/stories" className="small">
            All stories
          </Link>
        )}
      </div>
      {top.length ? (
        top.map((s, i) => (
          <Link key={s.id} to={`/stories/${s.id}`} className="row card-link" style={{ padding: '8px 0', borderBottom: i < top.length - 1 ? '1px solid var(--line)' : 0 }}>
            <span className="grow" style={{ fontWeight: 600 }}>
              {s.title}
            </span>
            <Pride n={s.pride} />
          </Link>
        ))
      ) : (
        <Empty title="Nothing here yet, and that's fine" action={<Link className="btn sm" to="/capture">Tell me about a win</Link>}>
          Big or small: a bug you squashed, a class you aced, a friend you helped.
        </Empty>
      )}
    </section>
  )
}

function Coverage({ stories }: { stories: Story[] }) {
  const counts = Object.fromEntries(COMPETENCIES.map((c) => [c.id, stories.filter((s) => s.competencies.includes(c.id)).length]))
  const missing = COMPETENCIES.filter((c) => !counts[c.id])
  return (
    <section className="card stack-sm" aria-labelledby="cov-h">
      <div className="spread">
        <h2 id="cov-h">Story coverage</h2>
        <span className="tiny muted">
          {COMPETENCIES.length - missing.length}/{COMPETENCIES.length} covered
        </span>
      </div>
      <p className="small muted">
        {missing.length
          ? `Interviewers will ask about these. Missing: ${missing
              .slice(0, 3)
              .map((m) => m.label.toLowerCase())
              .join(', ')}${missing.length > 3 ? '…' : ''}.`
          : 'Every competency has a story. Impressive.'}
      </p>
      <div className="coverage">
        {COMPETENCIES.map((c) => {
          const n = counts[c.id]
          return (
            <Link
              key={c.id}
              to={n ? `/stories?c=${c.id}` : `/capture?topic=${c.id}`}
              className={`cov ${n >= 2 ? 'strong' : n ? 'has' : 'missing'}`}
              title={c.blurb}
            >
              <span>{c.label}</span>
              <span className="n">{n || 'Add one'}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

const GROUPS: { kind: FactKind; title: string; cls?: string }[] = [
  { kind: 'value', title: 'Values', cls: 'gold' },
  { kind: 'like', title: 'Likes', cls: 'mint' },
  { kind: 'dislike', title: 'Dislikes', cls: 'rose' },
  { kind: 'trait', title: 'Traits' },
  { kind: 'quirk', title: 'Quirks' },
  { kind: 'goal', title: 'Heading toward', cls: 'gold' },
]

function AboutMe({ facts }: { facts: Fact[] }) {
  const any = GROUPS.some((g) => facts.some((f) => f.kind === g.kind))
  return (
    <section className="card stack" aria-labelledby="about-h">
      <div className="spread">
        <h2 id="about-h">What makes me me</h2>
        <Link to="/me" className="small">
          Edit
        </Link>
      </div>
      {any ? (
        GROUPS.map((g) => {
          const list = facts.filter((f) => f.kind === g.kind)
          if (!list.length) return null
          return (
            <div key={g.kind} className="stack-sm">
              <h3 className="small" style={{ color: 'var(--muted)' }}>
                {g.title}
              </h3>
              <div className="chips">
                {list.slice(-12).map((f) => (
                  <span key={f.id} className={`chip ${g.cls ?? ''}`}>
                    {f.text}
                  </span>
                ))}
              </div>
            </div>
          )
        })
      ) : (
        <p className="muted small">
          Likes, dislikes, values and quirks appear here as you chat. Try telling the biographer something you can't stand.
        </p>
      )}
    </section>
  )
}

function WeekRecap({ stories, facts, practice }: { stories: Story[]; facts: Fact[]; practice: PracticeLog[] }) {
  const weekAgo = Date.now() - 7 * 86_400_000
  const s = stories.filter((x) => x.createdAt > weekAgo)
  const f = facts.filter((x) => x.createdAt > weekAgo)
  const pr = practice.filter((x) => x.createdAt > weekAgo)
  if (!s.length && !f.length && !pr.length) return null
  const newComps = [...new Set(s.flatMap((x) => x.competencies))].slice(0, 3).map(competencyLabel)
  return (
    <section className="card tint stack-sm" aria-labelledby="week-h">
      <h2 id="week-h">Who you became this week</h2>
      <p>
        {[
          s.length && `${plural(s.length, 'new story', 'new stories')}`,
          f.length && `${plural(f.length, 'new thing', 'new things')} learned about you`,
          pr.length && `${plural(pr.length, 'practice session')}`,
        ]
          .filter(Boolean)
          .join(', ')}
        .
      </p>
      {newComps.length > 0 && <p className="small muted">You showed {newComps.join(', ').toLowerCase()}.</p>}
      {s[0] && (
        <p className="small">
          Highlight: <Link to={`/stories/${s[0].id}`}>{s[0].title}</Link>
        </p>
      )}
    </section>
  )
}
