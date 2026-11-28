// What she said, from the best source available (CLAUDE.md section 3):
//  - no key: the browser's speech recognition
//  - Sarvam key: the hold is also recorded and sent to Sarvam Saaras (code-mix);
//    its transcript wins, and the browser's text is the fallback if Sarvam fails.
// The browser recognizer still runs for the live interim text. Short hands-free
// answers ("అవును") stay with the browser: they must be instant.
import { useCallback, useEffect, useRef } from 'react'
import { ApiError } from '../api/client'
import { providers, reportFallback } from './providers'
import { devLog, speechSupported } from './speech'
import { useRecognizer } from './useRecognizer'
import { recorderSupported, useRecorder } from './useRecorder'

export interface Heard {
  text: string
  provider: 'browser' | 'sarvam'
  audio: Blob | null // kept for a second try in her second language
  confidence: number | null // browser recognizer only; null = not reported
}

const MIN_AUDIO_BYTES = 2000 // shorter than this is a click, not speech

/** Send audio to Sarvam STT. Returns the transcript, '' if it heard nothing, null if it failed. */
export async function sarvamStt(audio: Blob, lang: string): Promise<string | null> {
  const form = new FormData()
  form.append('audio', audio, audio.type.includes('ogg') ? 'speech.ogg' : audio.type.includes('mp4') ? 'speech.m4a' : 'speech.webm')
  form.append('language', lang)
  try {
    const res = await fetch('/api/stt', { method: 'POST', body: form })
    if (!res.ok) throw new ApiError(res.status, 'stt')
    const body = (await res.json()) as { transcript: string }
    reportFallback('stt', false)
    return body.transcript ?? ''
  } catch (err) {
    devLog('Sarvam STT failed, using the browser transcript', err)
    reportFallback('stt', true)
    return null
  }
}

export function useCapture() {
  const rec = useRecognizer()
  const confidenceOf = rec.confidence
  const recorder = useRecorder()
  const keyed = useRef(false)
  const releaseWait = useRef<(() => void) | null>(null)

  useEffect(() => {
    void providers().then((h) => (keyed.current = h?.providers.stt === 'sarvam' && recorderSupported()))
  }, [])

  const finish = useCallback(
    async (browserText: string, lang: string, recording: boolean): Promise<Heard> => {
      const audio = recording ? await recorder.stop() : null
      const confidence = confidenceOf()
      if (!audio || audio.size < MIN_AUDIO_BYTES) return { text: browserText, provider: 'browser', audio: null, confidence }
      const text = await sarvamStt(audio, lang)
      if (text === null || (!text.trim() && browserText.trim())) return { text: browserText, provider: 'browser', audio, confidence }
      return { text, provider: 'sarvam', audio, confidence: null }
    },
    [recorder, confidenceOf],
  )

  /** While the button is held. Resolves after release(). */
  const hold = useCallback(
    async (lang: string): Promise<Heard> => {
      const recording = keyed.current
      if (recording) void recorder.start()
      const released = new Promise<void>((resolve) => (releaseWait.current = resolve))
      const text = speechSupported() ? await rec.hold(lang) : ''
      // The browser recognizer may stop on its own (errors, Chrome ending early);
      // the recording for Sarvam must still run until she lets go.
      if (recording || !speechSupported()) await released
      return finish(text, lang, recording)
    },
    [rec, recorder, finish],
  )

  const release = useCallback(() => {
    rec.release()
    releaseWait.current?.()
    releaseWait.current = null
  }, [rec])

  /** A tap: keep listening until she stops talking (the recording keeps running). */
  const tapOnce = useCallback(
    async (lang: string, maxMs: number): Promise<Heard> => {
      rec.cancel()
      const recording = keyed.current
      return finish(await rec.once(lang, maxMs), lang, recording)
    },
    [rec, finish],
  )

  const cancel = useCallback(() => {
    rec.cancel()
    recorder.cancel()
    releaseWait.current = null
  }, [rec, recorder])

  return {
    hold, release, tapOnce, cancel, once: rec.once, interim: rec.interim, error: rec.error, lastError: rec.lastError,
    /** Voice works here: browser recognition, or recording for Sarvam. */
    canListen: () => speechSupported() || keyed.current,
  }
}
