// Read-back with the browser's speechSynthesis. If there is no voice for the
// language, we play a short tone and the caller shows the text large instead.
import { useCallback, useEffect, useRef } from 'react'
import { bcp47, devLog } from './speech'

export type SpeakResult = 'spoken' | 'no_voice'

function pickVoice(lang: string): SpeechSynthesisVoice | null {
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

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    // Voices load asynchronously in Chrome.
    ready.current = new Promise((resolve) => {
      if (window.speechSynthesis.getVoices().length) return resolve()
      window.speechSynthesis.addEventListener('voiceschanged', () => resolve(), { once: true })
      window.setTimeout(resolve, 1500)
    })
  }, [])

  const speak = useCallback(async (text: string, lang: string): Promise<SpeakResult> => {
    if (!text) return 'spoken'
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
      const done = () => resolve('spoken')
      u.onend = done
      u.onerror = done
      window.setTimeout(done, 12000) // never hang the flow on a stuck utterance
      window.speechSynthesis.speak(u)
    })
  }, [])

  const hasVoice = useCallback((lang: string) => pickVoice(lang) !== null, [])
  const stop = useCallback(() => window.speechSynthesis?.cancel(), [])

  return { speak, hasVoice, stop }
}
