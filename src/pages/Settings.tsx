import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Back, Busy, Sheet } from '../components/ui'
import { getSoundPrefs, play, setSoundPrefs, type SoundPrefs } from '../lib/sound'
import { DEFAULT_MODELS, DEFAULT_OPENAI_BASE, GEMINI_CHAIN, resetGeminiModel, testConnection } from '../lib/ai/providers'
import { toast } from '../lib/events'
import { useFacts, useProfile, useStories } from '../lib/hooks'
import { canSpeak, voices } from '../lib/speech'
import { exportAll, exportMarkdown, importAll, updateProfile, wipeAll } from '../lib/store'
import type { AISettings, ProviderId } from '../lib/types'

const PROVIDERS: { id: ProviderId; label: string; note: string }[] = [
  { id: 'gemini', label: 'Google Gemini', note: 'Free tier, no card. Recommended.' },
  { id: 'anthropic', label: 'Claude (Anthropic)', note: 'Paid API. Excellent writing and coaching.' },
  { id: 'openai', label: 'OpenAI-compatible', note: 'Groq, OpenRouter, OpenAI, local LLMs…' },
  { id: 'offline', label: 'Offline coach', note: 'No AI. Rules-based, private, instant.' },
]

function download(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export default function Settings() {
  const profile = useProfile()
  const facts = useFacts()
  const stories = useStories()
  const nav = useNavigate()
  const [ai, setAi] = useState<AISettings | null>(null)
  const [testing, setTesting] = useState(false)
  const [wipe, setWipe] = useState(false)
  const [voiceList, setVoiceList] = useState<SpeechSynthesisVoice[]>([])

  useEffect(() => {
    if (profile && !ai) setAi(profile.ai)
  }, [profile, ai])
  useEffect(() => {
    if (!canSpeak()) return
    const load = () => setVoiceList(voices())
    load()
    speechSynthesis.addEventListener?.('voiceschanged', load)
    return () => speechSynthesis.removeEventListener?.('voiceschanged', load)
  }, [])

  if (!profile || !ai || !facts || !stories) return null

  const set = (patch: Partial<AISettings>) => setAi({ ...ai, ...patch })
  const save = async () => {
    await updateProfile({ ai })
    resetGeminiModel()
    toast('AI settings saved')
  }
  const test = async () => {
    setTesting(true)
    try {
      await updateProfile({ ai })
      resetGeminiModel()
      const hello = await testConnection(ai)
      toast(`Connected. The AI says: "${hello}"`)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="stack">
      <header className="row">
        <Back to="/" />
        <h1 style={{ fontSize: '1.6rem' }}>Settings</h1>
      </header>

      <section className="card stack" aria-labelledby="ai-h">
        <h2 id="ai-h">AI</h2>
        <div className="stack-sm" role="radiogroup" aria-label="AI provider">
          {PROVIDERS.map((p) => (
            <label key={p.id} className={`option ${ai.provider === p.id ? 'right' : ''}`} style={{ cursor: 'pointer' }}>
              <input type="radio" name="provider" checked={ai.provider === p.id} onChange={() => set({ provider: p.id })} />
              <span className="grow">
                {p.label}
                <span className="tiny muted" style={{ display: 'block', fontWeight: 500 }}>
                  {p.note}
                </span>
              </span>
            </label>
          ))}
        </div>

        {ai.provider === 'gemini' && (
          <div className="stack-sm">
            <label className="field">
              <span>Gemini API key</span>
              <input className="input" type="password" autoComplete="off" spellCheck={false} value={ai.geminiKey ?? ''} onChange={(e) => set({ geminiKey: e.target.value.trim() })} placeholder="AIza…" />
              <span className="hint">
                Free at{' '}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                  aistudio.google.com/apikey
                </a>
                . Sign in, click "Create API key", paste it here.
              </span>
            </label>
            <label className="field">
              <span>Model</span>
              <select className="select" value={ai.geminiModel && ai.geminiModel !== 'auto' ? ai.geminiModel : 'auto'} onChange={(e) => set({ geminiModel: e.target.value })}>
                <option value="auto">Auto (recommended)</option>
                {[...new Set([...GEMINI_CHAIN, ...(ai.geminiModel && ai.geminiModel !== 'auto' ? [ai.geminiModel] : [])])].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <span className="hint">Auto starts with the fastest free model and switches to another if one is busy.</span>
            </label>
          </div>
        )}
        {ai.provider === 'anthropic' && (
          <div className="stack-sm">
            <label className="field">
              <span>Claude API key</span>
              <input className="input" type="password" autoComplete="off" spellCheck={false} value={ai.anthropicKey ?? ''} onChange={(e) => set({ anthropicKey: e.target.value.trim() })} placeholder="sk-ant-…" />
              <span className="hint">
                From{' '}
                <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">
                  platform.claude.com
                </a>
                . Pay-as-you-go.
              </span>
            </label>
            <label className="field">
              <span>Model</span>
              <input className="input" value={ai.anthropicModel ?? DEFAULT_MODELS.anthropic} onChange={(e) => set({ anthropicModel: e.target.value.trim() })} />
              <span className="hint">claude-opus-5-5 is the most capable; claude-haiku-5-5 is the cheapest and fastest.</span>
            </label>
          </div>
        )}
        {ai.provider === 'openai' && (
          <div className="stack-sm">
            <label className="field">
              <span>Base URL</span>
              <input className="input" value={ai.openaiBase ?? DEFAULT_OPENAI_BASE} onChange={(e) => set({ openaiBase: e.target.value.trim() })} />
              <span className="hint">Groq (free tier): {DEFAULT_OPENAI_BASE} · OpenRouter: https://openrouter.ai/api/v1</span>
            </label>
            <label className="field">
              <span>API key</span>
              <input className="input" type="password" autoComplete="off" spellCheck={false} value={ai.openaiKey ?? ''} onChange={(e) => set({ openaiKey: e.target.value.trim() })} />
            </label>
            <label className="field">
              <span>Model</span>
              <input className="input" value={ai.openaiModel ?? DEFAULT_MODELS.openai} onChange={(e) => set({ openaiModel: e.target.value.trim() })} />
            </label>
          </div>
        )}
        <p className="tiny muted">
          Keys are stored only on this device and sent only to the provider you choose. Exports never include them.
        </p>
        <div className="row">
          <button className="btn primary grow" onClick={save}>
            Save
          </button>
          {ai.provider !== 'offline' && (
            <button className="btn ghost grow" onClick={test} disabled={testing}>
              <Busy busy={testing}>Test connection</Busy>
            </button>
          )}
        </div>
      </section>

      <SoundSettings />

      {canSpeak() && (
        <section className="card stack" aria-labelledby="voice-h">
          <h2 id="voice-h">Read-aloud voice</h2>
          <label className="field">
            <span>Voice</span>
            <select className="select" value={profile.voiceName ?? ''} onChange={(e) => updateProfile({ voiceName: e.target.value || undefined })}>
              <option value="">System default</option>
              {voiceList.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Speed: {(profile.speechRate ?? 1).toFixed(2)}×</span>
            <input type="range" min={0.7} max={1.4} step={0.05} value={profile.speechRate ?? 1} onChange={(e) => updateProfile({ speechRate: Number(e.target.value) })} />
          </label>
          <button
            className="btn ghost sm"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => {
              speechSynthesis.cancel()
              const u = new SpeechSynthesisUtterance(`Hi${profile.name ? ` ${profile.name}` : ''}. This is how your stories will sound.`)
              const v = speechSynthesis.getVoices().find((x) => x.name === profile.voiceName)
              if (v) u.voice = v
              u.rate = profile.speechRate ?? 1
              speechSynthesis.speak(u)
            }}
          >
            Preview
          </button>
        </section>
      )}

      <section className="card stack" aria-labelledby="data-h">
        <h2 id="data-h">Your data</h2>
        <p className="small muted">
          Lore keeps everything in this browser: {stories.length} stories and {facts.length} facts. Back it up now and then, especially before clearing
          browser data.
        </p>
        <div className="row wrap">
          <button className="btn ghost sm" onClick={async () => download(`lore-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await exportAll(), null, 2))}>
            Export backup (JSON)
          </button>
          <button className="btn ghost sm" onClick={() => download('my-lore.md', exportMarkdown(profile, facts, stories), 'text/markdown')}>
            Export as Markdown
          </button>
          <label className="btn ghost sm" style={{ cursor: 'pointer' }}>
            Restore backup
            <input
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  await importAll(JSON.parse(await f.text()), 'merge')
                  toast('Backup restored')
                } catch (err) {
                  toast((err as Error).message || 'That file could not be read.', 'error')
                }
                e.target.value = ''
              }}
            />
          </label>
        </div>
        <button className="btn danger sm" style={{ alignSelf: 'flex-start' }} onClick={() => setWipe(true)}>
          Delete everything
        </button>
      </section>

      <section className="card stack-sm">
        <h2>About</h2>
        <p className="small muted">
          Lore is built on research about storytelling, self-presentation and wellbeing. <Link to="/research">See the research</Link>.
        </p>
        <p className="small muted">Install it: in your browser menu choose "Add to Home Screen" or "Install app". It works offline.</p>
      </section>

      <Sheet open={wipe} onClose={() => setWipe(false)} label="Delete everything">
        <div className="stack">
          <h2>Delete everything?</h2>
          <p className="muted">
            This erases all stories, facts, chats, practice history and settings from this device. Export a backup first if you might want it back.
          </p>
          <div className="row">
            <button className="btn ghost grow" onClick={() => setWipe(false)}>
              Cancel
            </button>
            <button
              className="btn danger grow"
              onClick={async () => {
                await wipeAll()
                setWipe(false)
                nav('/', { replace: true })
              }}
            >
              Delete everything
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

function SoundSettings() {
  const [p, setP] = useState<SoundPrefs>(getSoundPrefs)
  const change = (patch: Partial<SoundPrefs>, preview: 'toggle' | 'receive' | null = 'toggle') => {
    setSoundPrefs(patch)
    setP(getSoundPrefs())
    if (preview) play(preview)
  }
  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator
  return (
    <section className="card stack" aria-labelledby="sound-h">
      <h2 id="sound-h">Sound and feel</h2>
      <label className="switch-row" data-sound="own">
        <span className="grow">
          <b>Sound effects</b>
          <span className="tiny muted" style={{ display: 'block' }}>
            Soft chimes when you capture, level up and practise.
          </span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={p.on} onChange={(e) => change({ on: e.target.checked })} />
      </label>
      {p.on && (
        <label className="field">
          <span>Volume: {Math.round(p.volume * 100)}%</span>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={p.volume}
            onChange={(e) => change({ volume: Number(e.target.value) }, null)}
            onPointerUp={() => play('receive')}
            onKeyUp={() => play('receive')}
          />
        </label>
      )}
      {canVibrate && (
        <label className="switch-row" data-sound="own">
          <span className="grow">
            <b>Vibration</b>
            <span className="tiny muted" style={{ display: 'block' }}>
              A light buzz on taps and results, on phones that support it.
            </span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={p.haptics} onChange={(e) => change({ haptics: e.target.checked })} />
        </label>
      )}
    </section>
  )
}
