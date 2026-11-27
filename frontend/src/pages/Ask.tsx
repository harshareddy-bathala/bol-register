// Ask: a chat-style list of her questions and the spoken answers (CLAUDE.md 11.5).
// Answers come only from the database (POST /api/ask), high risk first.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import DueCard from '../components/DueCard'
import Footer from '../components/Footer'
import Header from '../components/Header'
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
    <div className="min-h-dvh bg-slate-100 pb-10">
      <Header />
      <main className="mx-auto max-w-md px-4 pt-4">
        <Link to="/" className="inline-flex min-h-12 items-center text-teal-800 underline">
          ← {t('back')}
        </Link>
        <h1 className="mb-3 text-2xl font-bold text-slate-900">{t('ask_title')}</h1>

        {entries.length === 0 && <p className="py-4 text-slate-600">{t('ask_empty')}</p>}
        <ol className="flex flex-col gap-3" data-testid="ask-history">
          {entries.map((e) => (
            <li key={e.at} className="flex flex-col gap-2">
              <p className="ml-10 self-end rounded-2xl rounded-br-sm bg-teal-700 px-4 py-2 text-white" aria-label={t('you')}>
                {e.question}
              </p>
              <div className="mr-6 rounded-2xl rounded-bl-sm bg-white p-3 shadow-sm" aria-label={t('app')}>
                <p className="text-lg font-semibold text-slate-900">{e.result.answer_text}</p>
                {e.result.items.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-2">
                    {e.result.items.map((item) => <DueCard key={item.due_id} item={item} />)}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
        <div ref={end} />

        {error && <p className="mt-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-amber-900">{t('network_error')}</p>}

        <div className="mt-4 grid gap-2">
          {['ask_tomorrow_q', 'ask_today_q'].map((k) => (
            <button
              key={k}
              type="button"
              disabled={busy}
              onClick={() => void ask(t(k))}
              data-testid={k}
              className="min-h-14 rounded-2xl border-2 border-teal-600 bg-white px-4 text-left text-lg font-semibold text-teal-800 disabled:opacity-50"
            >
              ❓ {t(k)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-600">{t('ask_hint')}</p>
        <TypeInstead disabled={busy} onSubmit={(text) => void ask(text)} />
        <Footer />
      </main>
    </div>
  )
}
