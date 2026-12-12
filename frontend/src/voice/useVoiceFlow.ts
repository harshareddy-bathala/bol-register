// The voice flow: one hook, one state object, explicit transitions (logged in dev).
// Speech, sample taps and typed text all enter through the same path.
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { api, ApiError, errorKey, isNetworkError, newClientId, type SaveVisitBody } from '../api/client'
import type { Candidate, Issue, ParseResult } from '../api/types'
import { scriptLang, SUPPORTED, tr } from '../i18n'
import {
  ANSWER_PHASES, firstFieldIssue, initialFlow, needsPerson, personIssue, withCorrection, withPersonAnswer,
  type FlowState, type Phase, type Source,
} from './flowState'
import { saveAsk } from './askHistory'
import type { PendingItem } from './pending'
import { cue } from './cues'
import { micControls } from './micControls'
import { personSteps } from './personSteps'
import { devLog, speechSupported } from './speech'
import { useLevelMeter, type LevelStats } from './useLevelMeter'
import { reportFallback } from './providers'
import { sarvamStt, useCapture } from './useCapture'
import { useSpeak } from './useSpeak'

const NOISY_FLOOR = 0.12 // RMS (0..1) of the quiet part of the clip; above this the room is loud
const LOW_CONFIDENCE = 0.5 // browser STT confidence below this, with almost nothing understood -> say it again

type NewPending = Omit<PendingItem, 'id' | 'at'>

export function useVoiceFlow(opts: {
  mainLang: string
  languages: string[]
  onSaved: () => void
  onPending: (item: NewPending) => void // network down: keep it on the phone
}) {
  const s = useRef<FlowState>(initialFlow(opts.mainLang))
  const [, render] = useReducer((x: number) => x + 1, 0)
  const rec = useCapture() // browser speech, plus Sarvam STT when a key is set
  const lastAudio = useRef<Blob | null>(null) // the last spoken visit, for a second-language retry
  const heardConfidence = useRef<number | null>(null) // browser STT confidence of the last spoken visit
  const meter = useLevelMeter()
  const tts = useSpeak()
  const stats = useRef<LevelStats>({ peak: 0, floor: 0 })
  const run = useRef(0) // bumps on cancel so stale async steps stop
  const pressedAt = useRef(0)
  const presetPerson = useRef<number | null>(null)

  const go = useCallback((phase: Phase, patch: Partial<FlowState> = {}) => {
    devLog(`${s.current.phase} → ${phase}`, patch)
    s.current = { ...s.current, hearing: false, tap: false, ...patch, phase } // any move ends hands-free listening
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
    go(s.current.phase, { hearing: true })
    await cue('listen')
    if (id !== run.current) return
    const text = await rec.once(s.current.lang)
    if (s.current.hearing) go(s.current.phase, { hearing: false })
    if (id === run.current && text.trim() && ANSWER_PHASES.includes(s.current.phase)) await answer(text)
  }

  // ---- Moving the card forward -------------------------------------------------

  const advance = async (draft: ParseResult) => {
    const personId = s.current.personId ?? draft.fields.person?.value?.beneficiary_id ?? null
    if (needsPerson(draft, personId)) {
      go('choosing_person', { draft, personId: null, expect: null, personStep: 'pick' })
      if (await say(draft.prompt)) await autoListen()
      return
    }
    if (personId === null) {
      if (personIssue(draft) === 'unknown_person') return people.askIsNew(draft)
      go('asking_field', { draft })
      return people.askName(draft.prompt)
    }
    const fieldIssue = firstFieldIssue(draft.issues)
    if (fieldIssue) {
      go('asking_field', { draft, personId, expect: fieldIssue.field })
      // 'visit': only a name was heard -> "What did you check for Padma?" (never an empty card)
      const ask = fieldIssue.field === 'visit' ? draft.prompt || t('reask.visit') : t(`reask.${fieldIssue.field}`)
      if (await say(ask)) await autoListen()
      return
    }
    go('confirming', { draft, personId, expect: null, personStep: null })
    const text = [draft.readback, draft.high_risk ? draft.risk_text : ''].filter(Boolean).join(' ')
    if (!(await say(text))) return
    go('awaiting_answer')
    await autoListen()
  }

  /** "Lakshmi not at home": move her due visit and say where it went; an unsure name is asked again. */
  const notHome = async (res: ParseResult, id: number) => {
    const personId = res.fields.person?.value?.beneficiary_id
    if (res.issues.length || !personId) {
      go('retry')
      await say(res.prompt)
      return
    }
    try {
      await api.movePersonDue(personId, { due_date: res.fields.next_visit_date?.value ?? undefined, not_home: !res.fields.next_visit_date?.value })
    } catch (err) {
      if (id !== run.current) return
      const noDue = err instanceof ApiError && err.status === 404
      go(noDue ? 'retry' : 'error', { message: '' })
      await say(noDue ? t('no_due') : t(errorKey(err)))
      return
    }
    if (id !== run.current) return
    opts.onSaved()
    go('saved', { draft: null, saved: null })
    await say(res.readback)
    window.setTimeout(() => id === run.current && s.current.phase === 'saved' && reset(), 4000)
  }

  const newVisit = async (text: string, source: Source, lang: string) => {
    const id = ++run.current
    const preset = presetPerson.current // the Person page she spoke from, if any
    presetPerson.current = null
    const confidence = source === 'voice' ? heardConfidence.current : null
    heardConfidence.current = null
    const unsure = confidence !== null && confidence < LOW_CONFIDENCE
    go('processing', {
      transcript: text, source, lang, draft: null, personId: null, expect: null, showText: false, unclear: 0, heardName: null,
      saved: null, personStep: null, standalone: false, ask: null,
    })
    let res: ParseResult
    try {
      res = await api.parse(text, lang, langs())
      // Spoken from her Person page and no name heard: the visit is hers (a name she says always wins).
      if (preset !== null && res.intent === 'visit' && !res.fields.person?.value && res.issues.some((i) => i.code === 'missing_name')) {
        res = await api.parse(text, lang, langs(), { beneficiary_id: preset })
      }
    } catch (err) {
      if (id !== run.current) return
      if (!isNetworkError(err)) return go('error', { message: t(errorKey(err)) })
      opts.onPending({ kind: 'parse', transcript: text, lang, source })
      go('retry', { message: t('waiting_network') }) // amber "waiting", not a red error
      await say(t('waiting_network'))
      return
    }
    if (id !== run.current) return
    if (res.extractor === 'llm' || res.fallback) reportFallback('extractor', !!res.fallback)
    // The recognizer itself was unsure and almost nothing was understood: never
    // build a card from a guess. Ask her to say it again (nothing is saved).
    const understood = Object.values(res.fields ?? {}).filter((f) => f && f.value != null).length
    if (unsure && res.intent === 'visit' && understood <= 1) {
      go('retry')
      await say(t('noisy'))
      return
    }
    if (res.intent === 'unclear') {
      const noFields = s.current.noFields + 1
      const noisy = source === 'voice' && (stats.current.floor > NOISY_FLOOR || unsure)
      const second = opts.languages.find((l) => l !== lang) ?? null
      const audio = source === 'voice' ? lastAudio.current : null
      if (noFields >= 2 && second && audio) {
        // Keyed mode: before suggesting her second language, try the same audio in it.
        lastAudio.current = null
        const again = await sarvamStt(audio, second)
        if (id !== run.current) return
        if (again?.trim()) return newVisit(again, 'voice', second)
      }
      go('retry', { noFields, suggestLang: noFields >= 2 ? second : null })
      await say(res.issues[0]?.code === 'empty_transcript' ? t('empty') : noisy ? t('noisy') : res.prompt || t('noisy'))
      return
    }
    if (res.intent === 'new_person') {
      // "కొత్త పేరు, సుజాత, రాజు భార్య" -> "సుజాత, రాజు భార్య. సరేనా?" -> yes adds her.
      if (res.issues.length) {
        go('retry')
        await say(res.prompt)
        return
      }
      go('choosing_person', { draft: res, expect: 'new_person', personStep: 'confirm_new', standalone: true })
      if (await say(res.person_readback)) await autoListen()
      return
    }
    if (res.intent === 'ask_today' || res.intent === 'ask_tomorrow' || res.intent === 'ask_incentive' || res.intent === 'ask_other') {
      return askQuestion(text, lang)
    }
    if (res.intent === 'not_home') return notHome(res, id)
    if (res.intent === 'help') {
      go('retry', { noFields: 0 })
      await say(res.prompt)
      return
    }
    if (res.intent !== 'visit') {
      go('retry')
      await say(t('nothing_open'))
      return
    }
    go('processing', { noFields: 0, suggestLang: null })
    await advance(res)
  }

  /** "రేపు ఎవరి ఇంటికి వెళ్లాలి?" -> spoken list from the database, shown as cards. */
  const askQuestion = async (text: string, lang: string) => {
    const id = run.current
    try {
      const result = await api.ask(text, lang, langs())
      if (id !== run.current) return
      saveAsk({ at: Date.now(), question: text, lang, result })
      go('idle', { ask: result, noFields: 0, suggestLang: null })
      await say(result.answer_text)
    } catch (err) {
      if (id === run.current) go('error', { message: t(isNetworkError(err) ? 'network_error' : errorKey(err)) })
    }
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
        // "Which Lakshmi?": she may answer with the village instead of yes/no
        candidates: st.personStep === 'pick' ? st.draft.beneficiary_candidates.map((c) => c.id) : undefined,
      })
    } catch (err) {
      if (id === run.current) go(prev, { message: t(isNetworkError(err) ? 'network_error' : errorKey(err)) })
      return
    }
    if (id !== run.current) return
    const draft = s.current.draft!

    if (prev === 'choosing_person' || (prev === 'asking_field' && st.expect === 'person')) {
      go(prev)
      return people.answer(res)
    }
    if (res.intent === 'confirm_yes' && prev !== 'asking_field') return save(true)
    if (res.intent === 'person' && res.fields.person?.value?.beneficiary_id) {
      // "no, it's Sunitha" on an open card: change only the person, keep every field.
      s.current = { ...s.current, personId: res.fields.person.value.beneficiary_id, personStep: null }
      return advance(withPersonAnswer(draft, res))
    }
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
    run.current++
    rec.cancel()
    tts.stop()
    await people.choose(c)
  }

  const save = async (confirmed: boolean) => {
    const st = s.current
    if (!st.draft || st.personId === null) return
    const id = run.current
    go('processing')
    const body: SaveVisitBody = {
      beneficiary_id: st.personId, language: st.lang, transcript: st.transcript,
      stt_provider: st.source === 'voice' ? st.stt : st.source, extractor: st.draft.extractor,
      visit_type: st.draft.visit_type, fields: st.draft.fields, confirmed,
      heard_name: st.heardName ?? undefined,
      client_id: newClientId(), // kept in the offline queue with the body, so a resend is the same save
    }
    try {
      const saved = await api.saveVisit(body)
      if (id !== run.current) return
      go('saved', { saved, draft: confirmed ? st.draft : null })
      if (confirmed) void cue('saved')
      opts.onSaved()
      await say(confirmed ? [t('saved'), saved.high_risk ? st.draft.risk_text : ''].filter(Boolean).join('. ') : t('not_confirmed'))
      window.setTimeout(() => id === run.current && s.current.phase === 'saved' && reset(), saved.high_risk ? 6000 : 4000)
    } catch (err) {
      if (id !== run.current) return
      const issues = (err instanceof ApiError && (err.detail as { issues?: Issue[] })?.issues) || null
      if (issues?.length) return advance({ ...st.draft, issues })
      if (!isNetworkError(err)) return go('error', { message: t(errorKey(err)) })
      // Keep the confirmed visit on the phone; Today sends it when the network is back.
      const p = st.draft.fields.person?.value
      opts.onPending({ kind: 'save', transcript: st.transcript, lang: st.lang, source: st.source, name: p?.name_native, body })
      go('saved', { draft: null, saved: null })
      await say(t('saved_offline'))
      window.setTimeout(() => id === run.current && s.current.phase === 'saved' && reset(), 4000)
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

  // Leaving Today, or the phone going to another app, always releases the mic
  // and stops talking. A half-done card stays; only listening is dropped.
  useEffect(() => {
    const quiet = () => {
      run.current++
      rec.cancel()
      meter.stop()
      tts.stop()
    }
    const hidden = () => {
      if (document.visibilityState !== 'hidden') return
      quiet()
      if (s.current.phase === 'listening') go('idle')
    }
    document.addEventListener('visibilitychange', hidden)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      quiet()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const people = personSteps({ s, run, go, say, autoListen, advance, t, onSaved: opts.onSaved, reset })

  const mic = micControls({
    s, run, go, say, rec, meter, tts, stats, lastAudio, heardConfidence, pressedAt, t, voiceLang, answer, newVisit,
  })

  /** Samples and typed text run exactly the same path as speech. */
  const submit = (text: string, source: Source, lang?: string) => {
    run.current++ // a read-back still playing must not move the card afterwards
    tts.stop()
    rec.cancel()
    if (s.current.draft && ANSWER_PHASES.includes(s.current.phase)) void answer(text)
    // Typed in Devanagari (or another script)? Run the visit in that language, even
    // one she did not pick: langs() then sends it to the parser with hers.
    else void newVisit(text, source, lang ?? scriptLang(text, opts.languages) ?? scriptLang(text, SUPPORTED) ?? voiceLang())
  }

  const tapRow = async (field: string) => {
    if (!s.current.draft) return
    run.current++
    rec.cancel()
    tts.stop()
    if (field === 'person') return people.askName()
    go('asking_field', { expect: field })
    if (await say(t(`reask.${field}`))) await autoListen()
  }

  return {
    state: s.current, level: meter.level, interim: rec.interim, recError: rec.error, speaking: tts.speaking, said: tts.said,
    pressMic: mic.press, releaseMic: mic.release, stopMic: mic.stop, cancelMic: mic.cancel, submit, reset, tapRow, listenAnswer: () => void mic.listenAnswer(),
    /** The orb held on another page: listen at once (ends at silence), for that person if she names no one. */
    listenNow: (personId: number | null) => {
      presetPerson.current = personId
      mic.press()
      mic.release()
    },
    confirm: () => {
      // Tapping ✔ during the read-back is normal: bump `run` first so the read-back's
      // pending continuation (go('awaiting_answer') etc.) cannot undo the save.
      run.current++
      tts.stop()
      rec.cancel()
      if (s.current.phase !== 'choosing_person') return void save(true)
      people.yes()
    },
    deny: () => {
      tts.stop()
      rec.cancel()
      people.no()
    },
    choose: (c: Candidate) => void choose(c),
    retrySave: () => {
      run.current++
      void save(true)
    },
    setLang: (lang: string) => go('idle', { lang, voiceLang: lang, suggestLang: null, noFields: 0 }),
  }
}
