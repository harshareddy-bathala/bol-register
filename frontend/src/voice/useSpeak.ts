// Read-back voice. With a Sarvam key: Bulbul audio from POST /api/tts.
// Otherwise (or if Sarvam fails): the browser's speechSynthesis. If there is no
// voice for the language, we play a short tone and the caller shows the text large.
import { useCallback, useEffect, useRef, useState } from 'react'
import { providers, reportFallback } from './providers'
import { bcp47, devLog } from './speech'

/** Fetch Sarvam audio for `text`; null if not keyed or it failed. */
async function sarvamAudio(text: string, lang: string): Promise<Blob | null> {
  const h = await providers()
  if (h?.providers.tts !== 'sarvam') return null
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language: lang }),
    })
    if (!res.ok) throw new Error(String(res.status))
    reportFallback('tts', false)
    return await res.blob()
  } catch (err) {
    devLog('Sarvam TTS failed, using the browser voice', err)
    reportFallback('tts', true)
    return null
  }
}

export type SpeakResult = 'spoken' | 'no_voice'

export function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null
  const tag = bcp47(lang).toLowerCase()
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((v) => v.lang.toLowerCase().replace('_', '-') === tag) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase())) ??
    null
  )
}

export function playTone() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.35)
    osc.onended = () => void ctx.close()
  } catch {
    /* no audio available */
  }
}

export function useSpeak() {
  const ready = useRef<Promise<void> | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const turn = useRef(0) // bumps on stop() so a late Sarvam response is not played
  const [speaking, setSpeaking] = useState(false) // drives the orb's speaking ripple
  // What is being said and how far it has got (characters), for the live caption.
  // upTo stays 0 when the voice gives no word timing; the caption then shows plain text.
  const [said, setSaid] = useState<{ text: string; upTo: number }>({ text: '', upTo: 0 })

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    // Voices load asynchronously in Chrome.
    ready.current = new Promise((resolve) => {
      if (window.speechSynthesis.getVoices().length) return resolve()
      window.speechSynthesis.addEventListener('voiceschanged', () => resolve(), { once: true })
      window.setTimeout(resolve, 1500)
    })
  }, [])

  const playBlob = (blob: Blob, id: number) =>
    new Promise<boolean>((resolve) => {
      if (id !== turn.current) return resolve(true)
      const url = URL.createObjectURL(blob)
      const el = new Audio(url)
      audio.current = el
      const done = (ok: boolean) => {
        URL.revokeObjectURL(url)
        if (audio.current === el) audio.current = null
        resolve(ok)
      }
      el.ontimeupdate = () => {
        if (el.duration > 0) setSaid((s) => ({ ...s, upTo: Math.round((s.text.length * el.currentTime) / el.duration) }))
      }
      el.onended = () => done(true)
      el.onpause = () => done(true) // stop() pauses it
      el.onerror = () => done(false)
      el.play().catch(() => done(false)) // e.g. autoplay blocked: fall back to the browser voice
    })

  const speak = useCallback(async (text: string, lang: string): Promise<SpeakResult> => {
    if (!text) return 'spoken'
    const id = ++turn.current
    setSpeaking(true)
    setSaid({ text, upTo: 0 })
    try {
      return await speakTurn(text, lang, id)
    } finally {
      if (id === turn.current) setSpeaking(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const speakTurn = async (text: string, lang: string, id: number): Promise<SpeakResult> => {
    const blob = await sarvamAudio(text, lang)
    if (id !== turn.current) return 'spoken'
    if (blob && (await playBlob(blob, id))) return 'spoken'
    if (id !== turn.current) return 'spoken'
    await ready.current
    const voice = pickVoice(lang)
    if (!voice) {
      devLog('no TTS voice for', lang)
      playTone()
      return 'no_voice'
    }
    window.speechSynthesis.cancel()
    return new Promise<SpeakResult>((resolve) => {
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice
      u.lang = voice.lang
      u.rate = 0.95
      // Android often never fires onend for network and Indic voices: also poll speaking,
      // and give up after a time that fits the sentence (never a fixed 12 s wait).
      let poll = 0
      let cap = 0
      const done = () => {
        window.clearInterval(poll)
        window.clearTimeout(cap)
        resolve('spoken')
      }
      u.onboundary = (e) => setSaid((s) => (s.text === text ? { text, upTo: e.charIndex + (e.charLength || 1) } : s))
      u.onend = done
      u.onerror = done
      u.onstart = () => {
        poll = window.setInterval(() => {
          const sy = window.speechSynthesis
          if (!sy.speaking && !sy.pending) done()
        }, 250)
      }
      cap = window.setTimeout(done, Math.min(20000, 2500 + text.length * 110))
      window.speechSynthesis.speak(u)
    })
  }

  const hasVoice = useCallback((lang: string) => pickVoice(lang) !== null, [])
  const stop = useCallback(() => {
    turn.current++
    setSpeaking(false)
    audio.current?.pause()
    window.speechSynthesis?.cancel()
  }, [])

  return { speak, hasVoice, stop, speaking, said }
}
