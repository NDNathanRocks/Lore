// Free, on-device speech via the Web Speech API.
import { useCallback, useEffect, useRef, useState } from 'react'

/* ----------------------------- Speech to text ---------------------------- */

interface SRResultList {
  length: number
  [i: number]: { isFinal: boolean; 0: { transcript: string } }
}
interface SREvent {
  resultIndex: number
  results: SRResultList
}
interface SR {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: SREvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

const SRClass = (): (new () => SR) | undefined =>
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { SpeechRecognition?: new () => SR }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition)

export const canListen = () => !!SRClass()

/**
 * Dictation hook. Calls onText with the full transcript (final + interim) while listening.
 * `base` is the text already in the field, so dictation appends to it.
 */
export function useDictation(onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rec = useRef<SR | null>(null)
  const base = useRef('')
  const finals = useRef('')
  const cb = useRef(onText)
  cb.current = onText

  const stop = useCallback(() => {
    rec.current?.stop()
  }, [])

  const start = useCallback((existing = '') => {
    const C = SRClass()
    if (!C) {
      setError('Voice input is not supported in this browser. Try Chrome, Edge or Safari.')
      return
    }
    setError(null)
    base.current = existing ? existing.replace(/\s*$/, ' ') : ''
    finals.current = ''
    const r = new C()
    r.lang = navigator.language || 'en-US'
    r.continuous = true
    r.interimResults = true
    r.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) finals.current += res[0].transcript
        else interim += res[0].transcript
      }
      cb.current((base.current + finals.current + interim).replace(/\s+/g, ' ').trimStart())
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed')
        setError('Microphone access is blocked. Allow it in your browser settings to talk instead of type.')
      else if (e.error !== 'aborted' && e.error !== 'no-speech') setError('Voice input stopped unexpectedly.')
    }
    r.onend = () => setListening(false)
    rec.current = r
    try {
      r.start()
      setListening(true)
    } catch {
      setListening(false)
    }
  }, [])

  useEffect(() => () => rec.current?.abort(), [])

  return { listening, start, stop, error, supported: canListen() }
}

/* ----------------------------- Text to speech ---------------------------- */

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function voices(): SpeechSynthesisVoice[] {
  if (!canSpeak()) return []
  return speechSynthesis.getVoices().filter((v) => v.lang.startsWith((navigator.language || 'en').slice(0, 2)))
}

export function useSpeaker(voiceName?: string, rate = 1) {
  const [speaking, setSpeaking] = useState(false)
  const speak = useCallback(
    (text: string) => {
      if (!canSpeak()) return
      speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      const v = speechSynthesis.getVoices().find((x) => x.name === voiceName)
      if (v) u.voice = v
      u.rate = rate
      u.onend = () => setSpeaking(false)
      u.onerror = () => setSpeaking(false)
      setSpeaking(true)
      speechSynthesis.speak(u)
    },
    [voiceName, rate],
  )
  const stop = useCallback(() => {
    if (canSpeak()) speechSynthesis.cancel()
    setSpeaking(false)
  }, [])
  useEffect(() => () => {
    if (canSpeak()) speechSynthesis.cancel()
  }, [])
  return { speak, stop, speaking, supported: canSpeak() }
}
