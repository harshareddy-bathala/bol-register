// Speech recognition for two ways of listening:
//  - hold(): while the big button is held. Chrome on Android may end
//    recognition early during a long hold; we restart it and append the text.
//  - once(): a short hands-free answer after a read-back ("అవును" / "కాదు, BP ...").
import { useCallback, useRef, useState } from 'react'
import { bcp47, devLog, readResults, recognizerCtor, type Recognizer } from './speech'

export type RecError = 'not-allowed' | 'audio-capture' | 'network' | 'unsupported' | null

/** The i18n key that explains a listening error, or null for "nothing heard" (no-speech). */
export function recErrorKey(e: RecError): 'mic_blocked' | 'mic_missing' | 'speech_network' | null {
  return e === 'not-allowed' ? 'mic_blocked' : e === 'audio-capture' ? 'mic_missing' : e === 'network' ? 'speech_network' : null
}

export function useRecognizer() {
  const [interim, setInterim] = useState('')
  const [error, setErrorState] = useState<RecError>(null)
  const errorRef = useRef<RecError>(null) // the same, readable right away (no re-render needed)
  const setError = useCallback((e: RecError) => {
    errorRef.current = e
    setErrorState(e)
  }, [])
  const recRef = useRef<Recognizer | null>(null)
  const heldRef = useRef(false)
  const doneText = useRef('') // text from sessions that already ended (restarts)
  const session = useRef<{ final: string; interim: string; confidence?: number | null }>({ final: '', interim: '' })
  const lowest = useRef<number | null>(null) // lowest reported confidence in this listen
  const resolveRef = useRef<((text: string) => void) | null>(null)
  const timerRef = useRef<number | undefined>(undefined)
  const quickEnds = useRef(0) // sessions in a row that ended at once with nothing heard

  const current = () => [doneText.current, session.current.final, session.current.interim].filter(Boolean).join(' ').trim()

  const finish = useCallback(() => {
    window.clearTimeout(timerRef.current)
    const text = current()
    recRef.current = null
    setInterim('')
    const resolve = resolveRef.current
    resolveRef.current = null
    devLog('heard:', text || '(nothing)')
    resolve?.(text)
  }, [])

  const begin = useCallback(
    (lang: string, continuous: boolean) => {
      const Ctor = recognizerCtor()
      if (!Ctor) {
        setError('unsupported')
        finish()
        return
      }
      const rec = new Ctor()
      rec.lang = bcp47(lang)
      rec.continuous = continuous
      rec.interimResults = true
      rec.maxAlternatives = 1
      session.current = { final: '', interim: '' }
      rec.onresult = (e) => {
        session.current = readResults(e)
        const c = session.current.confidence
        if (c != null) lowest.current = lowest.current === null ? c : Math.min(lowest.current, c)
        setInterim(current())
      }
      rec.onerror = (e) => {
        devLog('recognition error', e.error)
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setError('not-allowed')
        else if (e.error === 'audio-capture') setError('audio-capture')
        else if (e.error === 'network') setError('network')
        // 'no-speech' and 'aborted' are normal: we just return what we have.
        // A blocked or missing mic, or no speech service, will not fix itself: never
        // restart on it, even while held (it would loop ~25 times a second).
        if (e.error !== 'no-speech' && e.error !== 'aborted') heldRef.current = false
      }
      let startedAt = Date.now()
      rec.onend = () => {
        if (recRef.current !== rec) return
        // Chrome may end early during a long hold; a session that ends at once, with
        // nothing heard, three times in a row is not that: stop instead of looping.
        quickEnds.current = Date.now() - startedAt < 400 && !current() ? quickEnds.current + 1 : 0
        if (quickEnds.current >= 3) heldRef.current = false
        if (heldRef.current) {
          // Ended early while still held: keep the text and start again.
          doneText.current = current()
          session.current = { final: '', interim: '' }
          try {
            startedAt = Date.now()
            rec.start()
            return
          } catch {
            /* fall through and finish */
          }
        }
        finish()
      }
      recRef.current = rec
      setError(null)
      try {
        rec.start()
      } catch (err) {
        devLog('start failed', err)
        finish()
      }
    },
    [finish, setError],
  )

  /** Start listening while the button is held; release() returns the text. */
  const hold = useCallback(
    (lang: string): Promise<string> => {
      recRef.current?.abort()
      doneText.current = ''
      lowest.current = null
      quickEnds.current = 0
      heldRef.current = true
      const p = new Promise<string>((resolve) => (resolveRef.current = resolve))
      begin(lang, true)
      return p
    },
    [begin],
  )

  const release = useCallback(() => {
    heldRef.current = false
    const rec = recRef.current
    if (!rec) return
    rec.stop()
    // Safety net: some browsers never fire onend after stop().
    timerRef.current = window.setTimeout(finish, 1500)
  }, [finish])

  /** Listen for one short answer, ending at silence or after maxMs. */
  const once = useCallback(
    (lang: string, maxMs = 7000): Promise<string> => {
      recRef.current?.abort()
      doneText.current = ''
      lowest.current = null
      heldRef.current = false
      const p = new Promise<string>((resolve) => (resolveRef.current = resolve))
      begin(lang, false)
      timerRef.current = window.setTimeout(() => recRef.current?.stop(), maxMs)
      return p
    },
    [begin],
  )

  const cancel = useCallback(() => {
    heldRef.current = false
    const rec = recRef.current
    recRef.current = null
    rec?.abort()
    resolveRef.current = null
    setInterim('')
  }, [])

  /** Lowest confidence the browser reported for the last listen, or null if unknown. */
  const confidence = useCallback(() => lowest.current, [])

  /** The error of the last listen, read synchronously (e.g. right after hold() resolves). */
  const lastError = useCallback(() => errorRef.current, [])

  return { hold, release, once, cancel, interim, error, confidence, lastError }
}
