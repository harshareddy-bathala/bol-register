// The voice flow: one hook, one state object, explicit transitions (logged in dev).
// Speech, sample taps and typed text all enter through the same path.
import { useCallback, useReducer, useRef } from 'react'
import { api, ApiError } from '../api/client'
import type { Candidate, Issue, ParseResult } from '../api/types'
import { tr } from '../i18n'
import {
  ANSWER_PHASES, firstFieldIssue, initialFlow, needsPerson, withCorrection, withPerson,
  type FlowState, type Phase, type Source,
} from './flowState'
import { devLog, speechSupported } from './speech'
import { useLevelMeter, type LevelStats } from './useLevelMeter'
import { useRecognizer } from './useRecognizer'
import { useSpeak } from './useSpeak'

const NOISY_FLOOR = 0.12 // RMS (0..1) of the quiet part of the clip; above this the room is loud

export function useVoiceFlow(opts: { mainLang: string; languages: string[]; onSaved: () => void }) {
  const s = useRef<FlowState>(initialFlow(opts.mainLang))
  const [, render] = useReducer((x: number) => x + 1, 0)
  const rec = useRecognizer()
  const meter = useLevelMeter()
  const tts = useSpeak()
  const stats = useRef<LevelStats>({ peak: 0, floor: 0 })
  const run = useRef(0) // bumps on cancel so stale async steps stop
  const pressedAt = useRef(0)
  const TAP_MS = 400 // shorter than this = a tap: listen until she stops talking

  const go = useCallback((phase: Phase, patch: Partial<FlowState> = {}) => {
    devLog(`${s.current.phase} → ${phase}`, patch)
    s.current = { ...s.current, ...patch, phase }
    render()
  }, [])

  const t = (key: string, vars?: Record<string, string | number>) => tr(s.current.lang, key, vars)
  const langs = () => [s.current.lang, ...opts.languages.filter((l) => l !== s.current.lang)]
  const voiceLang = () => s.current.voiceLang ?? opts.mainLang

  /** Speak (or show large, with a tone, if there is no voice for this language). */
  const say = async (text: string) => {
    const id = run.current
    s.current = { ...s.current, message: text }
    render()
    const result = await tts.speak(text, s.current.lang)
    if (id !== run.current) return false
    if (result === 'no_voice') go(s.current.phase, { showText: true })
    return true
  }

  /** Hands-free answer after a read-back, only when the visit itself was spoken. */
  const autoListen = async () => {
    if (s.current.source !== 'voice' || !speechSupported()) return
    const id = run.current
    const text = await rec.once(s.current.lang)
    if (id === run.current && text.trim() && ANSWER_PHASES.includes(s.current.phase)) await answer(text)
  }

  // ---- Moving the card forward -------------------------------------------------

  const advance = async (draft: ParseResult) => {
    const personId = s.current.personId ?? draft.fields.person?.value?.beneficiary_id ?? null
    if (needsPerson(draft, personId)) {
      go('choosing_person', { draft, personId: null, expect: null })
      if (await say(draft.prompt)) await autoListen()
      return
    }
    const personIssue = draft.issues.find((i) => i.code === 'unknown_person' || i.code === 'missing_name')
    if (personIssue) {
      // Creating a new person by voice arrives in M3; until then ask again.
      go('retry', { draft: null, personId: null })
      await say(draft.prompt || t('noisy'))
      return
    }
    const fieldIssue = firstFieldIssue(draft.issues)
    if (fieldIssue) {
      go('asking_field', { draft, personId, expect: fieldIssue.field })
      if (await say(t(`reask.${fieldIssue.field}`))) await autoListen()
      return
    }
    go('confirming', { draft, personId, expect: null })
    const text = [draft.readback, draft.high_risk ? draft.risk_text : ''].filter(Boolean).join(' ')
    if (!(await say(text))) return
    go('awaiting_answer')
    await autoListen()
  }

  const newVisit = async (text: string, source: Source, lang: string) => {
    const id = ++run.current
    go('processing', { transcript: text, source, lang, draft: null, personId: null, expect: null, showText: false, unclear: 0, saved: null })
    let res: ParseResult
    try {
      res = await api.parse(text, lang, langs())
    } catch {
      if (id === run.current) go('error', { message: t('network_error') })
      return
    }
    if (id !== run.current) return
    if (res.intent === 'unclear') {
      const noFields = s.current.noFields + 1
      const noisy = source === 'voice' && stats.current.floor > NOISY_FLOOR
      const second = opts.languages.find((l) => l !== lang) ?? null
      go('retry', { noFields, suggestLang: noFields >= 2 ? second : null })
      await say(res.issues[0]?.code === 'empty_transcript' ? t('empty') : noisy ? t('noisy') : res.prompt || t('noisy'))
      return
    }
    if (res.intent !== 'visit') {
      go('retry')
      await say(res.intent.startsWith('confirm') ? t('nothing_open') : t('not_yet'))
      return
    }
    go('processing', { noFields: 0, suggestLang: null })
    await advance(res)
  }

  const answer = async (text: string) => {
    const st = s.current
    if (!st.draft) return
    const id = run.current
    const prev = st.phase
    go('processing', { resume: prev })
    let res: ParseResult
    try {
      res = await api.parse(text, st.lang, langs(), {
        fields: st.draft.fields, beneficiary_id: st.personId ?? undefined, expect: st.expect ?? undefined,
      })
    } catch {
      if (id === run.current) go(prev, { message: t('network_error') })
      return
    }
    if (id !== run.current) return
    const draft = s.current.draft!
    const cands = draft.beneficiary_candidates

    if (prev === 'choosing_person') {
      if (res.intent === 'confirm_yes') return choose(cands[0])
      if (res.intent === 'confirm_no' && cands.length === 2) return choose(cands[1])
      go('choosing_person')
      if (await say(draft.prompt)) await autoListen()
      return
    }
    if (res.intent === 'confirm_yes' && prev !== 'asking_field') return save(true)
    if (res.intent === 'confirm_no') {
      go('awaiting_answer')
      if (await say(res.prompt)) await autoListen()
      return
    }
    if (res.intent === 'correction' && res.changed_fields.length) {
      const next = withCorrection(draft, res)
      const issue = firstFieldIssue(next.issues)
      if (issue) return advance(next)
      go('confirming', { draft: next, expect: null, unclear: 0 })
      const said = [res.readback, next.high_risk ? next.risk_text : ''].filter(Boolean).join(' ')
      if (!(await say(said))) return
      go('awaiting_answer')
      return autoListen()
    }
    // Not understood: repeat once, then leave the visit as "not confirmed".
    const unclear = s.current.unclear + 1
    if (unclear >= 2 && prev !== 'asking_field') return save(false)
    go(prev === 'processing' ? 'awaiting_answer' : prev, { unclear })
    if (await say(prev === 'asking_field' ? t(`reask.${s.current.expect}`) : draft.readback)) await autoListen()
  }

  const choose = async (c: Candidate) => {
    const draft = s.current.draft
    if (!draft) return
    run.current++
    rec.cancel()
    s.current = { ...s.current, personId: c.id }
    await advance(withPerson(draft, c))
  }

  const save = async (confirmed: boolean) => {
    const st = s.current
    if (!st.draft || st.personId === null) return
    const id = run.current
    go('processing')
    try {
      const saved = await api.saveVisit({
        beneficiary_id: st.personId, language: st.lang, transcript: st.transcript,
        stt_provider: st.source === 'voice' ? 'browser' : st.source, extractor: st.draft.extractor,
        visit_type: st.draft.visit_type, fields: st.draft.fields, confirmed,
      })
      if (id !== run.current) return
      go('saved', { saved, draft: confirmed ? st.draft : null })
      opts.onSaved()
      await say(confirmed ? [t('saved'), saved.high_risk ? st.draft.risk_text : ''].filter(Boolean).join('. ') : t('not_confirmed'))
      window.setTimeout(() => id === run.current && s.current.phase === 'saved' && reset(), saved.high_risk ? 6000 : 3000)
    } catch (err) {
      if (id !== run.current) return
      const issues = (err instanceof ApiError && (err.detail as { issues?: Issue[] })?.issues) || null
      if (issues?.length) return advance({ ...st.draft, issues })
      go('error', { message: t('network_error') })
    }
  }

  // ---- Public controls ---------------------------------------------------------------

  const reset = useCallback(() => {
    run.current++
    rec.cancel()
    tts.stop()
    const keep = s.current
    s.current = { ...initialFlow(voiceLang()), noFields: keep.noFields, suggestLang: keep.suggestLang, voiceLang: keep.voiceLang }
    render()
  }, [rec, tts])

  const pressMic = () => {
    const st = s.current
    if (st.phase === 'processing' || st.phase === 'listening') return
    run.current++
    tts.stop()
    rec.cancel()
    const resume = ANSWER_PHASES.includes(st.phase) ? st.phase : null
    pressedAt.current = Date.now()
    go('listening', { resume, source: resume ? st.source : 'voice', lang: resume ? st.lang : voiceLang() })
    void meter.start()
    void rec.hold(s.current.lang).then(async (text) => {
      const back = s.current.resume
      if (!text.trim()) {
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

  const releaseMic = () => {
    if (s.current.phase !== 'listening') return
    if (Date.now() - pressedAt.current < TAP_MS) {
      // A tap, not a hold: keep the mic open until she stops talking.
      rec.cancel()
      stats.current = meter.stop()
      void tapListen()
      return
    }
    stats.current = meter.stop()
    rec.release()
  }

  const tapListen = async () => {
    const id = run.current
    const back = s.current.resume
    const text = await rec.once(s.current.lang, 10000)
    if (id !== run.current) return
    go(back ?? 'idle', { resume: null })
    if (!text.trim()) {
      if (!back) go('retry')
      await say(t('empty'))
      return
    }
    if (back) await answer(text)
    else await newVisit(text, 'voice', s.current.lang)
  }

  /** Samples and typed text run exactly the same path as speech. */
  const submit = (text: string, source: Source, lang?: string) => {
    tts.stop()
    rec.cancel()
    if (s.current.draft && ANSWER_PHASES.includes(s.current.phase)) void answer(text)
    else void newVisit(text, source, lang ?? voiceLang())
  }

  /** "🎤 Correct" button: listen once for a correction (any source). */
  const listenAnswer = async () => {
    if (!s.current.draft || !speechSupported()) return
    run.current++
    tts.stop()
    const id = run.current
    go(s.current.phase === 'confirming' ? 'awaiting_answer' : s.current.phase)
    const text = await rec.once(s.current.lang)
    if (id === run.current && text.trim()) await answer(text)
  }

  const tapRow = async (field: string) => {
    if (!s.current.draft) return
    run.current++
    rec.cancel()
    go('asking_field', { expect: field })
    if (await say(t(`reask.${field}`))) await autoListen()
  }

  return {
    state: s.current, level: meter.level, interim: rec.interim, recError: rec.error,
    pressMic, releaseMic, submit, reset, tapRow, listenAnswer: () => void listenAnswer(),
    confirm: () => (s.current.phase === 'choosing_person' ? undefined : void save(true)),
    choose: (c: Candidate) => void choose(c),
    retrySave: () => void save(true),
    setLang: (lang: string) => go('idle', { lang, voiceLang: lang, suggestLang: null, noFields: 0 }),
  }
}
