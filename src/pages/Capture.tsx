import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { capture, clearDraft } from '../lib/capture'
import { COMPETENCY_BY_ID } from '../lib/competencies'
import { hasKey } from '../lib/ai/keys'
import { useMessages, useProfile } from '../lib/hooks'
import { play } from '../lib/sound'
import { useDictation } from '../lib/speech'
import { addMessage } from '../lib/store'

const SUGGESTIONS = [
  'Fixed a nasty bug today',
  'I hate small talk',
  'My team shipped the scheduling tool',
  'Something I am quietly proud of…',
  'I had a rough interview',
]

export default function Capture() {
  const profile = useProfile()
  const messages = useMessages()
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const seeded = useRef(false)
  const d = useDictation(setText)
  const seen = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<Set<string>>(new Set())

  // Replies that arrive while you're here get a chime and type themselves in; history just appears.
  useEffect(() => {
    if (!messages) return
    if (!seen.current) {
      seen.current = new Set(messages.map((m) => m.id))
      return
    }
    const arrived = messages.filter((m) => !seen.current!.has(m.id))
    arrived.forEach((m) => seen.current!.add(m.id))
    if (!arrived.length) return
    setFresh((f) => new Set([...f, ...arrived.map((m) => m.id)]))
    const bio = arrived.filter((m) => m.role === 'biographer')
    if (!bio.length) return
    play('receive')
    const m = bio[bio.length - 1]
    const typing = typeMs(m.text)
    const stories = m.captured?.stories?.length ?? 0
    const facts = m.captured?.facts?.length ?? 0
    if (stories) window.setTimeout(() => play('story'), typing + 120)
    for (let k = 0; k < Math.min(facts, 4); k++) window.setTimeout(() => play('pluck'), typing + 120 + (stories ? 350 : 0) + k * 110)
  }, [messages])

  // Seed a question when arriving from the coverage map ("no failure story yet").
  useEffect(() => {
    const topic = params.get('topic')
    if (!topic || seeded.current || !COMPETENCY_BY_ID[topic]) return
    seeded.current = true
    clearDraft()
    const c = COMPETENCY_BY_ID[topic]
    void addMessage({ role: 'biographer', text: `Let's find you a ${c.label.toLowerCase()} story. ${c.questions[0]}` })
    setParams({}, { replace: true })
  }, [params, setParams])

  useLayoutEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages?.length, busy])

  useEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`
  }, [text])

  if (!profile || !messages) return null

  const send = async (value = text) => {
    const v = value.trim()
    if (!v || busy) return
    if (d.listening) d.stop()
    setText('')
    play('send')
    setBusy(true)
    try {
      await capture(v)
    } finally {
      setBusy(false)
      taRef.current?.focus()
    }
  }

  const welcome = params.get('welcome') === '1' || messages.length === 0
  const aiOn = hasKey(profile.ai) && profile.ai.provider !== 'offline'

  return (
    <div className="stack" style={{ paddingBottom: 96 }}>
      <header className="page-head">
        <div>
          <h1>Biographer</h1>
          <p className="muted small">Talk like you would to a friend. I'll do the organising.</p>
        </div>
        <Link to="/import" className="btn ghost sm">
          <Icon name="upload" size={16} /> Import
        </Link>
      </header>

      {!aiOn && (
        <div className="card flat small row" style={{ padding: 12 }}>
          <Icon name="info" size={18} />
          <span className="grow">
            Offline coach is on. <Link to="/settings">Add a free AI key</Link> for sharper follow-ups.
          </span>
        </div>
      )}

      <div className="chat" aria-live="polite">
        {welcome && messages.length === 0 && (
          <div className="bubble bio">
            {profile.name ? `Hey ${profile.name}! ` : 'Hey! '}I'm your biographer. Tell me anything: something that
            happened today, a thing you love or can't stand, a win, a mess. I'll ask one question at a time and quietly
            turn it into your story bank.
          </div>
        )}
        {messages.map((m) => (
          <Message key={m.id} m={m} fresh={fresh.has(m.id)} />
        ))}
        {busy && (
          <div className="typing" aria-label="Biographer is typing">
            <i />
            <i />
            <i />
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="composer">
        {messages.length < 2 && !text && (
          <div className="suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} className="chip outline" style={{ background: 'var(--paper)' }} onClick={() => setText(s.replace('…', ' '))}>
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          className="composer-inner"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <textarea
            ref={taRef}
            rows={1}
            value={text}
            aria-label="Message the biographer"
            placeholder={d.listening ? 'Listening…' : 'What happened today?'}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void send()
              }
            }}
          />
          {d.supported && (
            <button
              type="button"
              className={`icon-btn ${d.listening ? 'on listening-glow' : ''}`}
              aria-label={d.listening ? 'Stop voice input' : 'Talk instead of typing'}
              aria-pressed={d.listening}
              onClick={() => (d.listening ? d.stop() : d.start(text))}
            >
              <Icon name={d.listening ? 'stop' : 'mic'} />
            </button>
          )}
          <button className="send" data-sound="own" aria-label="Send" disabled={!text.trim() || busy}>
            <Icon name="send" size={20} stroke={2.4} />
          </button>
        </form>
        {d.error && <p className="tiny" style={{ color: '#a3214a', padding: '6px 8px 0' }}>{d.error}</p>}
      </div>
    </div>
  )
}

const typeMs = (text: string) =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(1400, text.split(/\s+/).length * 38)

/** Reveals a reply word by word. Screen readers get the whole text at once. */
function Typewriter({ text }: { text: string }) {
  const words = text.split(/(\s+)/)
  const total = typeMs(text)
  const [n, setN] = useState(total ? 0 : words.length)
  useEffect(() => {
    if (!total) return
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / total)
      setN(Math.ceil(k * words.length))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [total, words.length])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.slice(0, n).join('')}
        {n < words.length && <span className="caret" />}
      </span>
    </>
  )
}

function Message({ m, fresh }: { m: import('../lib/types').ChatMessage; fresh: boolean }) {
  const facts = m.captured?.facts ?? []
  const stories = m.captured?.stories ?? []
  const delay = fresh ? typeMs(m.text) + 120 : 0
  const pop = (i: number) => (fresh ? ({ animationDelay: `${delay + i * 110}ms` } as CSSProperties) : undefined)
  return (
    <>
      <div className={`bubble ${m.role === 'user' ? 'user' : 'bio'}${fresh ? ' arrive' : ''}`}>{fresh && m.role !== 'user' ? <Typewriter text={m.text} /> : m.text}</div>
      {(facts.length > 0 || stories.length > 0) && (
        <div className={`receipt${fresh ? ' fresh' : ''}`} aria-label="Captured">
          {stories.map((s, i) => {
            const [id, label] = s.split('|')
            return (
              <Link key={id} className="story" to={`/stories/${id}`} style={pop(i)}>
                ✦ {label}
              </Link>
            )
          })}
          {facts.map((f, i) => (
            <Link key={f} to="/me" style={pop(stories.length + i)}>
              + {f}
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
