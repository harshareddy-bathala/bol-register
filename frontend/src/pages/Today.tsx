// Today screen: due list (high risk red on top, overdue amber), visits saved
// today, the hold-to-talk button, samples and "type instead".
import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import { useFetch } from '../api/useFetch'
import AskAnswer from '../components/AskAnswer'
import ConfirmCard from '../components/ConfirmCard'
import DueCard from '../components/DueCard'
import { FlowNotice, FlowWarnings } from '../components/FlowBanner'
import Footer from '../components/Footer'
import { formatDate } from '../components/format'
import Header from '../components/Header'
import MicButton from '../components/MicButton'
import PendingCard from '../components/PendingCard'
import SamplesPanel from '../components/SamplesPanel'
import { PRACTICE } from '../samples'
import TypeInstead from '../components/TypeInstead'
import VisitedCard from '../components/VisitedCard'
import { useT } from '../i18n'
import { usePending } from '../voice/pending'
import { useProviders } from '../voice/providers'
import { speechSupported } from '../voice/speech'
import { recorderSupported } from '../voice/useRecorder'
import { useRetryPending } from '../voice/useRetryPending'
import { useVoiceFlow } from '../voice/useVoiceFlow'

export default function Today({ profile }: { profile: Profile | null }) {
  const { t, lang } = useT()
  const { data, error, loading, reload } = useFetch(() => api.today())
  const languages = profile?.languages ?? [lang]
  const pending = usePending()
  const flow = useVoiceFlow({ mainLang: languages[0] ?? lang, languages, onSaved: reload, onPending: pending.add })
  const st = flow.state

  // Onboarding's practice run: "/?practice=1" runs her language's golden sentence once.
  const [params, setParams] = useSearchParams()
  const practice = params.get('practice') === '1' && !!profile
  useEffect(() => {
    if (!practice || !profile) return
    setParams({}, { replace: true })
    const l = profile.languages[0] ?? 'te'
    flow.submit(PRACTICE[l] ?? PRACTICE.en, 'sample', l)
  }, [practice]) // eslint-disable-line react-hooks/exhaustive-deps
  useRetryPending({
    items: pending.items, online: pending.online, phase: st.phase, remove: pending.remove, add: pending.add,
    submit: flow.submit, onSent: reload,
  })
  const prov = useProviders()
  // Voice works with browser recognition, or (with a Sarvam key) by recording for Sarvam STT.
  const speechOk = speechSupported() || (prov?.providers.stt === 'sarvam' && recorderSupported())
  const busy = st.phase === 'processing'
  const cardOpen = !!st.draft && st.phase !== 'idle' && st.phase !== 'retry' && st.phase !== 'error'
  const micLabel = st.phase === 'listening' ? t('listening') : cardOpen ? t('hold_to_answer') : t('hold_to_speak')

  return (
    <div className="min-h-dvh bg-slate-100 pb-52">
      <Header subtitle={profile ? `${profile.name} · ${profile.village}` : undefined} />

      <main className="mx-auto max-w-md px-4 pt-4">
        <FlowWarnings lang={st.lang} speechOk={speechOk} micBlocked={flow.recError === 'not-allowed'} />

        <div className="mb-3 mt-3 flex items-baseline justify-between">
          <h1 className="text-2xl font-bold text-slate-900">{t('today_title')}</h1>
          {data && <span className="text-sm font-medium text-slate-600">{t('due_count', { n: data.items.length })}</span>}
        </div>
        {data && <p className="-mt-2 mb-3 text-sm text-slate-600">{formatDate(data.date, lang, true)}</p>}

        {/* Quick questions (the same as asking with the mic) */}
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => flow.submit(t('ask_tomorrow_q'), 'sample', lang)}
            data-testid="ask-tomorrow"
            className="min-h-12 rounded-full border-2 border-teal-600 bg-white px-4 text-sm font-semibold text-teal-800"
          >
            ❓ {t('ask_tomorrow_q')}
          </button>
          <Link to="/ask" className="inline-flex min-h-12 items-center rounded-full px-3 text-sm text-teal-800 underline">
            {t('ask_title')}
          </Link>
        </div>

        {st.ask && <AskAnswer result={st.ask} onClose={flow.reset} />}

        {loading && !data && <p className="py-8 text-center text-slate-600">{t('loading')}</p>}
        {error && (
          <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-900">
            <p>{t('error_api')}</p>
            <button type="button" onClick={reload} className="mt-3 min-h-12 rounded-xl bg-amber-600 px-4 font-semibold text-white">
              {t('retry')}
            </button>
          </div>
        )}

        {pending.items.length > 0 && (
          <section className="mb-3" aria-label={t('pending_title')}>
            <h2 className="mb-2 text-base font-semibold text-amber-800">{t('pending_title')}</h2>
            <ul className="flex flex-col gap-2">
              {pending.items.map((item) => (
                <PendingCard
                  key={item.id}
                  item={item}
                  online={pending.online}
                  onOpen={() => {
                    pending.remove(item.id)
                    flow.submit(item.transcript, item.source, item.lang)
                  }}
                />
              ))}
            </ul>
          </section>
        )}

        {data && (
          <>
            {data.visited.some((v) => v.high_risk || !v.confirmed) && (
              <ul className="mb-3 flex flex-col gap-3">
                {data.visited.filter((v) => v.high_risk || !v.confirmed).map((v) => <VisitedCard key={v.visit_id} item={v} />)}
              </ul>
            )}
            {data.items.length === 0 ? (
              <p className="py-8 text-center text-slate-600">{t('nothing_due')}</p>
            ) : (
              <ul className="flex flex-col gap-3" data-testid="due-list">
                {data.items.map((item) => <DueCard key={item.due_id} item={item} />)}
              </ul>
            )}
            {data.visited.some((v) => !v.high_risk && v.confirmed) && (
              <>
                <h2 className="mb-2 mt-5 text-base font-semibold text-slate-700">{t('visited_today')}</h2>
                <ul className="flex flex-col gap-2">
                  {data.visited.filter((v) => !v.high_risk && v.confirmed).map((v) => <VisitedCard key={v.visit_id} item={v} />)}
                </ul>
              </>
            )}
          </>
        )}

        <SamplesPanel disabled={busy} onPick={(s) => flow.submit(s.text, 'sample', s.lang)} />
        <TypeInstead disabled={busy} onSubmit={(text) => flow.submit(text, 'typed')} />
        <Footer />
      </main>

      {cardOpen && st.draft && (
        <ConfirmCard
          draft={st.draft}
          phase={st.phase}
          personStep={st.personStep}
          lang={st.lang}
          message={st.message}
          showText={st.showText}
          expect={st.expect}
          onYes={flow.confirm}
          onNo={flow.deny}
          listening={st.phase === 'listening'}
          level={flow.level}
          interim={flow.interim}
          onPress={flow.pressMic}
          onRelease={flow.releaseMic}
          onCancel={flow.reset}
          onTapRow={(f) => void flow.tapRow(f)}
          onChoose={flow.choose}
          onType={(text) => flow.submit(text, 'typed')}
        />
      )}

      {!cardOpen && (
      <MicButton
        listening={st.phase === 'listening'}
        busy={busy}
        disabled={!speechOk || st.phase === 'saved'}
        level={flow.level}
        interim={flow.interim}
        label={micLabel}
        onPress={flow.pressMic}
        onRelease={flow.releaseMic}
        notice={<FlowNotice state={st} onSwitchLang={flow.setLang} onDismiss={flow.reset} />}
      />
      )}
    </div>
  )
}
