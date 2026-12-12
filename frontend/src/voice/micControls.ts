// The mic controls of the voice flow (CLAUDE.md section 9):
//  - press + hold, release: hold-to-talk
//  - a press shorter than TAP_MS is a tap: listen until she stops talking
//  - the "🎤 Correct" button: listen once for a correction
// Speech for an open card is an answer; otherwise it is a new visit.
import { cue } from './cues'
import { ANSWER_PHASES, type FlowState, type Phase, type Source } from './flowState'
import { speechSupported } from './speech'
import type { Heard, useCapture } from './useCapture'
import { recErrorKey } from './useRecognizer'
import type { LevelStats, useLevelMeter } from './useLevelMeter'
import type { useSpeak } from './useSpeak'

const TAP_MS = 400 // shorter than this = a tap: listen until she stops talking

type Ref<T> = { current: T }

export interface MicKit {
  s: Ref<FlowState>
  run: Ref<number>
  go: (phase: Phase, patch?: Partial<FlowState>) => void
  say: (text: string) => Promise<boolean>
  rec: ReturnType<typeof useCapture>
  meter: ReturnType<typeof useLevelMeter>
  tts: ReturnType<typeof useSpeak>
  stats: Ref<LevelStats>
  lastAudio: Ref<Blob | null>
  heardConfidence: Ref<number | null>
  pressedAt: Ref<number>
  t: (key: string, vars?: Record<string, string | number>) => string
  voiceLang: () => string
  answer: (text: string) => Promise<void>
  newVisit: (text: string, source: Source, lang: string) => Promise<void>
}

export function micControls(k: MicKit) {
  const { s, run, go, say, rec, meter, tts, stats, lastAudio, heardConfidence, pressedAt, t, voiceLang, answer, newVisit } = k

  const press = () => {
    const st = s.current
    if (st.phase === 'listening' && st.tap) return stop() // a second click (or Space) ends a click-listen
    if (st.phase === 'processing' || st.phase === 'listening') return
    run.current++
    tts.stop()
    rec.cancel()
    const resume = ANSWER_PHASES.includes(st.phase) ? st.phase : null
    pressedAt.current = Date.now()
    go('listening', { resume, source: resume ? st.source : 'voice', lang: resume ? st.lang : voiceLang() })
    void meter.start()
    void rec.hold(s.current.lang).then(async (heard) => {
      const text = heard.text
      noteHeard(heard)
      const back = s.current.resume
      if (!text.trim()) {
        if (micBlocked(back)) return
        const noisy = stats.current.peak > 0.35
        go(back ?? 'retry', { resume: null })
        await say(noisy ? t('noisy') : t('empty'))
        return
      }
      if (back) {
        go(back, { resume: null, source: 'voice' })
        await answer(text)
      } else await newVisit(text, 'voice', s.current.lang)
    })
  }

  const release = () => {
    if (s.current.phase !== 'listening' || s.current.tap) return
    if (Date.now() - pressedAt.current < TAP_MS) {
      // A tap, not a hold: keep the mic open until she stops talking (or presses Stop).
      stats.current = meter.stop()
      go('listening', { tap: true })
      void tapListen()
      return
    }
    stats.current = meter.stop()
    // Show "thinking" the moment her finger lifts, not when the browser finishes (up to 1.5 s).
    go('processing')
    rec.release()
  }

  /** Stop a click-listen now and use what was heard so far. */
  const stop = () => {
    if (s.current.phase !== 'listening') return
    stats.current = meter.stop()
    go('processing')
    rec.release()
  }

  /** Esc: close the mic and drop what was heard. */
  const cancel = () => {
    const st = s.current
    if (st.phase !== 'listening') return
    run.current++
    rec.cancel()
    meter.stop()
    go(st.resume ?? 'idle', { resume: null })
  }

  /**
   * The browser refused the mic (or there is none): leave "listening" at once, even
   * if her finger is still on the orb, stop the level meter, and say why, instead of
   * "I didn't hear anything".
   */
  const micBlocked = (back: Phase | null): boolean => {
    const key = recErrorKey(rec.lastError())
    if (!key) return false
    meter.stop()
    // On an open card the message shows in the card's own caption; otherwise as a toast.
    go(back ?? 'retry', { resume: null, message: t(key), showText: false })
    return true
  }

  /** Remember which STT produced the text (saved with the visit) and the audio. */
  const noteHeard = (heard: Heard) => {
    if (s.current.resume) return // an answer on the card, not the visit itself
    lastAudio.current = heard.audio
    heardConfidence.current = heard.confidence
    s.current = { ...s.current, stt: heard.provider }
  }

  const tapListen = async () => {
    const id = run.current
    const back = s.current.resume
    const heard = await rec.tapOnce(s.current.lang, 10000)
    if (id !== run.current) return
    const text = heard.text
    noteHeard(heard)
    if (!text.trim() && micBlocked(back)) return
    go(back ?? 'idle', { resume: null })
    if (!text.trim()) {
      if (!back) go('retry')
      await say(t('empty'))
      return
    }
    if (back) await answer(text)
    else await newVisit(text, 'voice', s.current.lang)
  }

  /** "🎤 Correct" button: listen once for a correction (any source). */
  const listenAnswer = async () => {
    if (!s.current.draft || !speechSupported()) return // hold-to-talk on it still works with Sarvam
    run.current++
    tts.stop()
    const id = run.current
    go(s.current.phase === 'confirming' ? 'awaiting_answer' : s.current.phase, { hearing: true })
    await cue('listen')
    if (id !== run.current) return
    const text = await rec.once(s.current.lang)
    if (s.current.hearing) go(s.current.phase, { hearing: false })
    if (id !== run.current) return
    if (text.trim()) await answer(text)
    else micBlocked(s.current.phase)
  }

  return { press, release, stop, cancel, listenAnswer }
}
