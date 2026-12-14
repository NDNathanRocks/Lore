import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../components/Icon'
import { Sigil } from '../components/Sigil'
import { addFacts, getProfile, updateProfile } from '../lib/store'

const STAGES = ['New-grad software developer', 'Student', 'Career switcher', 'Early-career professional', 'Experienced professional']

export default function Onboarding() {
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [stage, setStage] = useState('')
  const [aim, setAim] = useState('')
  const [key, setKey] = useState('')

  const finish = async () => {
    const p = await getProfile()
    await updateProfile({
      name: name.trim(),
      stage: stage.trim() || undefined,
      aim: aim.trim() || undefined,
      onboarded: true,
      ai: key.trim() ? { ...p.ai, provider: 'gemini', geminiKey: key.trim() } : { ...p.ai, provider: p.ai.geminiKey ? 'gemini' : 'offline' },
    })
    if (aim.trim()) await addFacts([{ kind: 'goal', text: aim.trim() }], 'manual')
    nav('/capture?welcome=1', { replace: true })
  }

  if (step === 0)
    return (
      <div className="onboard">
        <div className="sigil-reveal">
          <Sigil seed="lore" stories={3} level={2} color="#5b45e0" size={112} progress={0.35} />
        </div>
        <h1>Your life is full of good stories.</h1>
        <p className="lede">
          Lore helps you catch them as they happen, shape them into stories you can tell, and remember them when it
          counts: in interviews, at networking events, on dates, or just on a hard day.
        </p>
        <ul className="kbd-list muted">
          <li>Talk to the biographer like you would a friend. It does the organising.</li>
          <li>Watch your character sheet grow: strengths, values, proudest moments.</li>
          <li>Practise recalling the right story under pressure.</li>
        </ul>
        <p className="small muted">Everything stays on this device. Export or delete it any time.</p>
        <button className="btn primary block" onClick={() => setStep(1)}>
          Start my lore
        </button>
      </div>
    )

  if (step === 1)
    return (
      <form
        className="onboard"
        onSubmit={(e) => {
          e.preventDefault()
          setStep(2)
        }}
      >
        <h1 style={{ fontSize: '2rem' }}>First, who's the main character?</h1>
        <label className="field">
          <span>What should I call you?</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Your first name" autoComplete="given-name" />
        </label>
        <div className="field">
          <span>Where are you right now?</span>
          <div className="chips">
            {STAGES.map((s) => (
              <button type="button" key={s} className={`chip ${stage === s ? 'on' : 'outline'}`} onClick={() => setStage(s)} aria-pressed={stage === s}>
                {s}
              </button>
            ))}
          </div>
          <input className="input" value={STAGES.includes(stage) ? '' : stage} onChange={(e) => setStage(e.target.value)} placeholder="Or describe it yourself" aria-label="Describe where you are" />
        </div>
        <label className="field">
          <span>What are you working toward?</span>
          <input className="input" value={aim} onChange={(e) => setAim(e.target.value)} placeholder="e.g. my first full-time SWE role" />
          <span className="hint">Optional. It helps the biographer ask better questions.</span>
        </label>
        <button className="btn primary block" disabled={!name.trim()}>
          Continue
        </button>
      </form>
    )

  return (
    <form
      className="onboard"
      onSubmit={(e) => {
        e.preventDefault()
        void finish()
      }}
    >
      <h1 style={{ fontSize: '2rem' }}>Want a smarter biographer?</h1>
      <p className="lede">
        Lore works fully offline with a built-in coach. Add a free Google Gemini key and the biographer gets much
        better at follow-up questions, coaching and writing your stories.
      </p>
      <ol className="kbd-list small">
        <li>
          Open{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
            aistudio.google.com/apikey
          </a>{' '}
          and sign in with Google.
        </li>
        <li>Click "Create API key", copy it, paste it here. It's free, no card needed.</li>
      </ol>
      <label className="field">
        <span>Gemini API key</span>
        <input className="input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste your key (optional)" autoComplete="off" spellCheck={false} />
        <span className="hint">Stored only on this device and sent only to Google. You can change it later in Settings.</span>
      </label>
      <button className="btn primary block">
        {key.trim() ? 'Save key and meet the biographer' : 'Skip for now'} <Icon name="send" size={18} />
      </button>
    </form>
  )
}
