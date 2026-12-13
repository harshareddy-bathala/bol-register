// Ask: a chat-style list of her questions and the spoken answers (CLAUDE.md 11.5).
// Answers come only from the database (POST /api/ask), high risk first. Each
// answer is led by the orb, which ripples while it is being spoken.
import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import AppNav from '../components/AppNav'
import ClaimCard from '../components/ClaimCard'
import DueCard from '../components/DueCard'
import PersonRowCard from '../components/PersonRowCard'
import Footer from '../components/Footer'
import { plain } from '../components/format'
import Header from '../components/Header'
import { MicIcon, QuestionIcon } from '../components/icons'
import Orb from '../components/motion/Orb'
import TypeInstead from '../components/TypeInstead'
import { useT } from '../i18n'
import { loadAsks, saveAsk, type AskEntry } from '../voice/askHistory'
import { useSpeak } from '../voice/useSpeak'
import MicButton from '../components/MicButton'
import Chip from '../components/ui/Chip'
import { useMedia } from '../lib/useMedia'
import { speechSupported } from '../voice/speech'
import { useSpaceToTalk } from '../voice/useSpaceToTalk'
import { NoVoiceChip, NoVoiceToast } from '../components/FlowBanner'
import { Toast, ToastLayer } from '../components/Toast'
import { useLevelMeter } from '../voice/useLevelMeter'
import { recErrorKey, useRecognizer } from '../voice/useRecognizer'

export default function Ask({ profile }: { profile: Profile | null }) {
  const { t, lang } = useT()
  const [entries, setEntries] = useState<AskEntry[]>(loadAsks)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [announce, setAnnounce] = useState('') // the newest answer, for screen readers
  const tts = useSpeak()
  const end = useRef<HTMLDivElement>(null)
  const languages = profile?.languages ?? [lang]
  const last = entries[entries.length - 1]?.at

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [entries.length])
  const stop = tts.stop // stable (useCallback)
  useEffect(() => {
    return () => stop() // stop speaking when leaving the page
  }, [stop])

  // Ask by voice right here: hold the orb (or tap it and speak for a few seconds).
  const rec = useRecognizer()
  const meter = useLevelMeter()
  const [listening, setListening] = useState(false)
  const pressedAt = useRef(0)
  const desktop = useMedia('(min-width: 1024px)')
  const speechOk = speechSupported()
  const [voiceHelp, setVoiceHelp] = useState(false)
  const [micError, setMicError] = useState<string | null>(null) // i18n key of a listening error
  const press = () => {
    if (busy || listening) return
    tts.stop()
    pressedAt.current = Date.now()
    setListening(true)
    setMicError(null)
    void meter.start()
    void rec.hold(languages[0] ?? lang).then((text) => {
      meter.stop()
      window.clearTimeout(tapTimer.current)
      setTapping(false)
      setListening(false) // also when the browser refused the mic while she still holds the orb
      if (text.trim()) return void ask(text.trim())
      // Never silent: the mic or speech-service problem, else "I didn't hear anything".
      setMicError(recErrorKey(rec.lastError()) ?? 'empty')
    })
  }
  // A tap (or click) listens for a few seconds, with a Stop button; a second press stops it.
  const [tapping, setTapping] = useState(false)
  const tapTimer = useRef(0)
  const stopListen = () => {
    window.clearTimeout(tapTimer.current)
    setTapping(false)
    rec.release()
  }
  const release = () => {
    if (!listening || tapping) return
    if (Date.now() - pressedAt.current < 400) {
      setTapping(true)
      tapTimer.current = window.setTimeout(stopListen, 4500)
    } else rec.release()
  }
  const cancelListen = () => {
    if (!listening) return
    window.clearTimeout(tapTimer.current)
    setTapping(false)
    rec.cancel()
    meter.stop()
    setListening(false)
  }
  useSpaceToTalk({ press: () => (tapping ? stopListen() : press()), release, cancel: cancelListen, enabled: speechOk })
  const mic = (variant: 'bar' | 'panel') => (
    <MicButton
      variant={variant}
      listening={listening}
      busy={busy}
      speaking={tts.speaking}
      disabled={!speechOk}
      level={meter.level}
      interim={rec.interim}
      label={listening ? t('listening') : t('hold_to_speak')}
      onPress={() => (tapping ? stopListen() : press())}
      onRelease={release}
      tapping={tapping}
      onStop={stopListen}
    />
  )

  const ask = async (question: string) => {
    if (!question.trim() || busy) return
    setBusy(true)
    setError(false)
    tts.stop()
    try {
      const result = await api.ask(question, lang, languages)
      setEntries(saveAsk({ at: Date.now(), question, lang, result }))
      setAnnounce(result.answer_text)
      void tts.speak(result.answer_text, lang)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh bg-paper pb-40 lg:pb-10" lang={lang}>
      <Header />
      <main className="mx-auto max-w-md px-4 pt-6 lg:max-w-2xl">
        <h1 className="font-display mb-5 text-[36px] leading-tight text-ink">{t('ask_title')}</h1>
        {!speechOk && (
          <div className="mb-4">
            <NoVoiceChip lang={lang} show open={voiceHelp} onToggle={() => setVoiceHelp((v) => !v)} />
          </div>
        )}

        {entries.length === 0 && (
          <div className="flex items-center gap-3 rounded-[24px] border border-line bg-surface p-4">
            <Orb state="rest" size={44} icon={null} />
            <p className="text-[15px] text-ink-2">{t('ask_empty')}</p>
          </div>
        )}
        <ol className="flex flex-col gap-5" data-testid="ask-history">
          {entries.map((e) => (
            <li key={e.at} className="flex flex-col gap-2.5">
              <p className="ml-12 self-end rounded-[22px] rounded-br-md bg-ink px-4 py-2.5 text-[16px] text-paper" aria-label={t('you')}>
                {e.question}
              </p>
              <div className="flex items-start gap-2.5" aria-label={t('app')}>
                <Orb state={tts.speaking && e.at === last ? 'speaking' : busy && e.at === last ? 'thinking' : 'rest'} size={36} icon={null} className="mt-1" />
                <div className="min-w-0 flex-1 rounded-[22px] rounded-tl-md border border-line bg-surface p-4">
                  <p className="text-[17px] font-semibold leading-snug text-ink">{e.result.answer_text}</p>
                  {e.result.claim && <div className="mt-3"><ClaimCard claim={e.result.claim} /></div>}
                  {e.result.items.length > 0 && (
                    <ul className="mt-3 flex flex-col gap-2.5">
                      {e.result.items.map((item) => <DueCard key={item.due_id} item={item} />)}
                    </ul>
                  )}
                  {(e.result.people?.length ?? 0) > 0 && (
                    <ul className="mt-3 flex flex-col gap-2.5" data-testid="ask-people">
                      {e.result.people!.map((p) => <PersonRowCard key={p.id} p={p} testId="ask-person" />)}
                    </ul>
                  )}
                  {/* Which engine answered, like the header chip (a technical note, so English). */}
                  {e.result.answered_by === 'llm' && (
                    <p className="mt-2.5 text-[12px] text-mute" lang="en" data-testid="answered-by-llm">Sarvam LLM · from your register only</p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div ref={end} />
        {/* Polite live region: a screen reader hears each new answer (old ones stay quiet). */}
        <p className="sr-only" aria-live="polite" data-testid="ask-live">{announce}</p>


        {desktop && <div className="mt-8 rounded-[28px] border border-line bg-surface px-6 pb-5 pt-8">{mic('panel')}</div>}
        <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)] lg:[mask-image:none]">
          {['ask_tomorrow_q', 'ask_today_q', 'ask_risk_q', 'ask_person_q', 'ask_incentive_q'].map((k) => (
            <Chip key={k} disabled={busy} onClick={() => void ask(t(k))} data-testid={k}>
              <QuestionIcon className="h-4 w-4 shrink-0" />
              {plain(t(k))}
            </Chip>
          ))}
        </div>
        {/* "Hold the orb" only when the orb works; otherwise the warning above says what to do. */}
        {speechOk && <p className="mt-3 text-[13.5px] text-mute">{t('ask_hint')}</p>}
        <TypeInstead disabled={busy} onSubmit={(text) => void ask(text)} />
      </main>
      <Footer />
      {!desktop ? <AppNav center={mic('bar')} /> : null}
      <ToastLayer dock={!desktop}>
        {error && (
          <Toast lang={lang} onDismiss={() => setError(false)} testId="ask-error">
            {t('network_error')}
          </Toast>
        )}
        {micError && (
          <Toast lang={lang} onDismiss={() => setMicError(null)} icon={<MicIcon className="h-5 w-5" />} testId="mic-error">
            {t(micError)}
          </Toast>
        )}
        {voiceHelp && <NoVoiceToast lang={lang} where="ask" onClose={() => setVoiceHelp(false)} />}
      </ToastLayer>
    </div>
  )
}
