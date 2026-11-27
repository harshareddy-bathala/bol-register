// Today screen: due list (high risk red on top, overdue amber), visits saved
// today, and the breathing-orb mic. Phone: a dock with samples and Ask beside
// the orb. Desktop: the list on the left, the orb and samples in a side panel.
import { Rise } from 'cube-motion/react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import { useFetch } from '../api/useFetch'
import AskAnswer from '../components/AskAnswer'
import ConfirmCard from '../components/ConfirmCard'
import DueCard from '../components/DueCard'
import { FlowNotice, FlowWarnings } from '../components/FlowBanner'
import Footer from '../components/Footer'
import { formatDate, plain } from '../components/format'
import Header from '../components/Header'
import { ChatIcon, ListIcon, QuestionIcon } from '../components/icons'
import Figure from '../components/illustrations/Figure'
import MicButton, { DockTool } from '../components/MicButton'
import PendingCard from '../components/PendingCard'
import SamplesSheet, { SamplesList } from '../components/SamplesPanel'
import TypeInstead from '../components/TypeInstead'
import VisitedCard from '../components/VisitedCard'
import { useT } from '../i18n'
import { useMorphNavigate } from '../lib/navigate'
import { useMedia } from '../lib/useMedia'
import { PRACTICE } from '../samples'
import Coach from '../components/Coach'
import { PRACTICE_SAID_KEY } from '../components/onboarding/PracticeStep'
import { usePending } from '../voice/pending'
import { useProviders } from '../voice/providers'
import { speechSupported } from '../voice/speech'
import { recorderSupported } from '../voice/useRecorder'
import { useRetryPending } from '../voice/useRetryPending'
import { useVoiceFlow } from '../voice/useVoiceFlow'

function Count({ n, label, tone }: { n: number; label: string; tone?: 'risk' }) {
  return (
    <div className="min-w-0 border-l border-line pl-3 first:border-l-0 first:pl-0">
      <p className={`font-display nums text-[34px] leading-none ${tone === 'risk' && n > 0 ? 'text-risk' : 'text-ink'}`}>{n}</p>
      <p className="mt-1.5 text-[12.5px] leading-tight text-mute">{label}</p>
    </div>
  )
}

export default function Today({ profile }: { profile: Profile | null }) {
  const { t, lang } = useT()
  const { data, error, loading, reload } = useFetch(() => api.today())
  const languages = profile?.languages ?? [lang]
  const pending = usePending()
  const flow = useVoiceFlow({ mainLang: languages[0] ?? lang, languages, onSaved: reload, onPending: pending.add })
  const st = flow.state
  const desktop = useMedia('(min-width: 1024px)')
  const go = useMorphNavigate()
  const [samplesOpen, setSamplesOpen] = useState(false)

  // Onboarding's practice run: "/app?practice=1" runs her language's golden sentence once.
  const [params, setParams] = useSearchParams()
  const practice = params.get('practice') === '1' && !!profile
  useEffect(() => {
    if (!practice || !profile) return
    setParams({}, { replace: true })
    const l = profile.languages[0] ?? 'te'
    let said: string | null = null
    try {
      said = window.sessionStorage.getItem(PRACTICE_SAID_KEY)
      window.sessionStorage.removeItem(PRACTICE_SAID_KEY)
    } catch {
      /* use the sample */
    }
    if (said) flow.submit(said, 'voice', l)
    else flow.submit(PRACTICE[l] ?? PRACTICE.en, 'sample', l)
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
  const micLabel = st.phase === 'listening' ? t('listening') : flow.speaking ? t('speaking') : cardOpen ? t('hold_to_answer') : t('hold_to_speak')

  const attention = data?.visited.filter((v) => v.high_risk || !v.confirmed) ?? []
  const done = data?.visited.filter((v) => !v.high_risk && v.confirmed) ?? []
  const riskCount = (data?.items.filter((i) => i.high_risk).length ?? 0) + attention.filter((v) => v.high_risk).length
  const pickSample = (s: { text: string; lang: string }) => flow.submit(s.text, 'sample', s.lang)

  const mic = (variant: 'dock' | 'panel') => (
    <MicButton
      variant={variant}
      listening={st.phase === 'listening'}
      busy={busy}
      speaking={flow.speaking}
      saved={st.phase === 'saved' && !!st.saved}
      disabled={!speechOk || st.phase === 'saved'}
      level={flow.level}
      interim={flow.interim}
      label={micLabel}
      onPress={flow.pressMic}
      onRelease={flow.releaseMic}
      notice={<FlowNotice state={st} onSwitchLang={flow.setLang} onDismiss={flow.reset} />}
      left={variant === 'dock' && <DockTool icon={<ListIcon className="h-5 w-5" />} label={t('try_sample')} onClick={() => setSamplesOpen(true)} coach="samples" />}
      right={variant === 'dock' && <DockTool icon={<ChatIcon className="h-5 w-5" />} label={t('ask_title')} onClick={() => go('/app/ask')} />}
    />
  )

  return (
    <div className="min-h-dvh bg-paper pb-64 lg:pb-10" lang={lang}>
      {/* While a sheet is open, the page behind it is inert: no focus, hidden from screen readers. */}
      <div inert={cardOpen || samplesOpen}>
      <Header subtitle={profile ? `${profile.name} · ${profile.village}` : undefined} />

      <div className="mx-auto max-w-md px-4 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:px-8">
        <main className="min-w-0 pt-5">
          <FlowWarnings lang={st.lang} speechOk={speechOk} micBlocked={flow.recError === 'not-allowed'} />

          <div className="mt-2 flex items-end justify-between gap-3">
            <div className="min-w-0">
              {data && <p className="text-[13.5px] text-mute">{formatDate(data.date, lang, true)}</p>}
              <h1 className="font-display mt-1 text-[36px] leading-[1.05] text-ink lg:text-[44px]">{t('today_title')}</h1>
            </div>
          </div>

          {data && (
            <div className="mt-5 grid grid-cols-3 gap-3 border-y border-line py-4">
              <Count n={data.items.length} label={t('count_due')} />
              <Count n={riskCount} label={t('high_risk')} tone="risk" />
              <Count n={data.visited.length} label={t('visited_today')} />
            </div>
          )}

          {/* Quick question (the same as asking with the mic) */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => flow.submit(t('ask_tomorrow_q'), 'sample', lang)}
              data-testid="ask-tomorrow"
              className="press inline-flex min-h-12 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-[15px] font-medium text-ink hover:border-ink"
            >
              <QuestionIcon className="h-5 w-5" />
              {plain(t('ask_tomorrow_q'))}
            </button>
          </div>

          <div className="mt-5">
            {st.ask && <AskAnswer result={st.ask} onClose={flow.reset} speaking={flow.speaking} />}

            {loading && !data && <p className="py-10 text-center text-mute">{t('loading')}</p>}
            {error && (
              <div className="mb-4 rounded-3xl border border-wait-line bg-wait-bg p-4 text-wait">
                <p>{t('error_api')}</p>
                <button type="button" onClick={reload} className="press mt-3 min-h-11 rounded-full bg-ink px-5 font-medium text-paper">
                  {t('retry')}
                </button>
              </div>
            )}

            {pending.items.length > 0 && (
              <section className="mb-6" aria-label={t('pending_title')}>
                <h2 className="mb-2.5 text-[13.5px] font-semibold text-wait">{t('pending_title')}</h2>
                <ul className="flex flex-col gap-2.5">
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
                {attention.length > 0 && (
                  <section className="mb-6">
                    <h2 className="mb-2.5 text-[13.5px] font-semibold text-ink-2">{t('sec_attention')}</h2>
                    <ul className="flex flex-col gap-2.5">
                      {attention.map((v) => <VisitedCard key={v.visit_id} item={v} />)}
                    </ul>
                  </section>
                )}
                <section>
                  <h2 className="mb-2.5 text-[13.5px] font-semibold text-ink-2">{t('sec_due')}</h2>
                  {data.items.length === 0 ? (
                    <div className="rounded-[24px] border border-line bg-surface px-6 pb-6 pt-2 text-center">
                      <Figure name="basket" label={t('nothing_due')} className="mx-auto max-w-[260px]" />
                      <p className="text-[16px] text-ink-2">{t('nothing_due')}</p>
                    </div>
                  ) : (
                    <Rise as="ul" targets="children" className="flex flex-col gap-2.5" data-testid="due-list" data-coach="cards">
                      {data.items.map((item) => <DueCard key={item.due_id} item={item} />)}
                    </Rise>
                  )}
                </section>
                {done.length > 0 && (
                  <section className="mt-6">
                    <h2 className="mb-2.5 text-[13.5px] font-semibold text-ink-2">{t('visited_today')}</h2>
                    <ul className="flex flex-col gap-2.5">
                      {done.map((v) => <VisitedCard key={v.visit_id} item={v} />)}
                    </ul>
                  </section>
                )}
              </>
            )}

            {!desktop && <TypeInstead disabled={busy} onSubmit={(text) => flow.submit(text, 'typed')} />}
            <Footer />
          </div>
        </main>

        {/* Desktop side panel: the orb, then the testing aids */}
        {desktop && (
          <aside className="pt-5">
            <div className="sticky top-24 flex flex-col gap-4">
              <div className="rounded-[28px] border border-line bg-surface px-6 pb-5 pt-8">{!cardOpen ? mic('panel') : <div className="h-[200px]" />}</div>
              <div className="rounded-[28px] border border-line bg-surface p-5" data-coach="samples">
                <h2 className="font-display text-[22px] text-ink">{t('try_sample')}</h2>
                <div className="mt-1 max-h-[42vh] overflow-y-auto pr-1">
                  <SamplesList disabled={busy} onPick={pickSample} />
                </div>
                <TypeInstead disabled={busy} onSubmit={(text) => flow.submit(text, 'typed')} />
              </div>
            </div>
          </aside>
        )}
      </div>
      </div>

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
          speaking={flow.speaking}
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

      {!desktop && !cardOpen && mic('dock')}
      <Coach ready={!!data && !cardOpen && !samplesOpen && st.phase === 'idle' && !practice} />
      {!desktop && <SamplesSheet open={samplesOpen} onClose={() => setSamplesOpen(false)} onPick={pickSample} disabled={busy} />}
    </div>
  )
}
