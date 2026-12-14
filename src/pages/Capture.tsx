import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { capture, clearDraft } from '../lib/capture'
import { COMPETENCY_BY_ID } from '../lib/competencies'
import { hasKey } from '../lib/ai/keys'
import { useMessages, useProfile } from '../lib/hooks'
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
          <Message key={m.id} m={m} />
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
          <button className="send" aria-label="Send" disabled={!text.trim() || busy}>
            <Icon name="send" size={20} stroke={2.4} />
          </button>
        </form>
        {d.error && <p className="tiny" style={{ color: '#a3214a', padding: '6px 8px 0' }}>{d.error}</p>}
      </div>
    </div>
  )
}

function Message({ m }: { m: import('../lib/types').ChatMessage }) {
  const facts = m.captured?.facts ?? []
  const stories = m.captured?.stories ?? []
  return (
    <>
      <div className={`bubble ${m.role === 'user' ? 'user' : 'bio'}`}>{m.text}</div>
      {(facts.length > 0 || stories.length > 0) && (
        <div className="receipt" aria-label="Captured">
          {stories.map((s) => {
            const [id, label] = s.split('|')
            return (
              <Link key={id} className="story" to={`/stories/${id}`}>
                ✦ {label}
              </Link>
            )
          })}
          {facts.map((f) => (
            <Link key={f} to="/me">
              + {f}
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
