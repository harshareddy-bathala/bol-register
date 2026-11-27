// Ask: a chat-style list of her questions and the spoken answers (CLAUDE.md 11.5).
// Answers come only from the database (POST /api/ask), high risk first. Each
// answer is led by the orb, which ripples while it is being spoken.
import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import AppNav from '../components/AppNav'
import DueCard from '../components/DueCard'
import Footer from '../components/Footer'
import { plain } from '../components/format'
import Header from '../components/Header'
import { QuestionIcon } from '../components/icons'
import Orb from '../components/motion/Orb'
import TypeInstead from '../components/TypeInstead'
import { useT } from '../i18n'
import { loadAsks, saveAsk, type AskEntry } from '../voice/askHistory'
import { useSpeak } from '../voice/useSpeak'

export default function Ask({ profile }: { profile: Profile | null }) {
  const { t, lang } = useT()
  const [entries, setEntries] = useState<AskEntry[]>(loadAsks)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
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

  const ask = async (question: string) => {
    if (!question.trim() || busy) return
    setBusy(true)
    setError(false)
    tts.stop()
    try {
      const result = await api.ask(question, lang, languages)
      setEntries(saveAsk({ at: Date.now(), question, lang, result }))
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
                  {e.result.items.length > 0 && (
                    <ul className="mt-3 flex flex-col gap-2.5">
                      {e.result.items.map((item) => <DueCard key={item.due_id} item={item} />)}
                    </ul>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div ref={end} />

        {error && <p className="mt-4 rounded-2xl border border-wait-line bg-wait-bg p-3.5 text-wait">{t('network_error')}</p>}

        <div className="mt-6 grid gap-2.5">
          {['ask_tomorrow_q', 'ask_today_q'].map((k) => (
            <button
              key={k}
              type="button"
              disabled={busy}
              onClick={() => void ask(t(k))}
              data-testid={k}
              className="press flex min-h-14 items-center gap-3 rounded-full border border-line-strong bg-surface px-5 text-left text-[16px] font-medium text-ink hover:border-ink disabled:opacity-50"
            >
              <QuestionIcon className="h-5 w-5 shrink-0" />
              {plain(t(k))}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[13.5px] text-mute">{t('ask_hint')}</p>
        <TypeInstead disabled={busy} onSubmit={(text) => void ask(text)} />
      </main>
      <Footer />
      <AppNav />
    </div>
  )
}
