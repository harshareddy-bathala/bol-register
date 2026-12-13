// Today screen: due list (high risk red on top, overdue amber), visits saved
// today, and the breathing-orb mic. Phone: a dock with samples and Ask beside
// the orb. Desktop: the list on the left, the orb and samples in a side panel.
import { Rise } from 'cube-motion/react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import { useFetch } from '../api/useFetch'
import AskAnswer from '../components/AskAnswer'
import ConfirmCard from '../components/ConfirmCard'
import DueCard from '../components/DueCard'
import { FlowNotice, NoVoiceChip, NoVoiceToast } from '../components/FlowBanner'
import { Toast, ToastLayer } from '../components/Toast'
import Footer from '../components/Footer'
import { formatDate, plain } from '../components/format'
import Header from '../components/Header'
import AppNav from '../components/AppNav'
import { ListIcon, QuestionIcon, RupeeIcon } from '../components/icons'
import MicButton from '../components/MicButton'
import TodaySummary from '../components/TodaySummary'
import Chip from '../components/ui/Chip'
import EmptyState from '../components/ui/EmptyState'
import { SkeletonCards, SkeletonSummary } from '../components/ui/Skeleton'
import PendingCard from '../components/PendingCard'
import SamplesSheet, { SamplesList } from '../components/SamplesPanel'
import TypeInstead from '../components/TypeInstead'
import ReplyCard from '../components/ReplyCard'
import VisitedCard from '../components/VisitedCard'
import { useT } from '../i18n'
import { useMedia } from '../lib/useMedia'
import { PRACTICE } from '../samples'
import Coach from '../components/Coach'
import { PAIR_EXPIRED_KEY, PRACTICE_SAID_KEY } from '../lib/firstRun'
import { usePending } from '../voice/pending'
import { useProviders } from '../voice/providers'
import { speechSupported } from '../voice/speech'
import { useSpaceToTalk } from '../voice/useSpaceToTalk'
import { recorderSupported } from '../voice/useRecorder'
import { useRetryPending } from '../voice/useRetryPending'
import { useVoiceFlow } from '../voice/useVoiceFlow'

export default function Today({ profile }: { profile: Profile | null }) {
  const { t, lang } = useT()
  const { data, error, loading, reload, refresh } = useFetch(() => api.today(undefined, lang))
  // The ANM's replies arrive by themselves: a quiet refresh every 8 s while the app is in view.
  useEffect(() => {
    const id = window.setInterval(() => document.visibilityState === 'visible' && refresh(), 8000)
    return () => window.clearInterval(id)
  }, [refresh])
  const replies = data?.replies ?? []
  const [heard, setHeard] = useState<number[]>([])
  const shownReplies = replies.filter((r) => !heard.includes(r.id))
  const replyCount = useRef(0)
  useEffect(() => {
    if (shownReplies.length > replyCount.current) navigator.vibrate?.([60, 80, 60]) // a reply came in
    replyCount.current = shownReplies.length
  }, [shownReplies.length])
  const markHeard = (id: number) => {
    setHeard((h) => [...h, id])
    api.referralHeard(id).then(refresh).catch(() => undefined) // shown again later if this fails
  }
  const languages = profile?.languages ?? [lang]
  const pending = usePending()
  const flow = useVoiceFlow({ mainLang: languages[0] ?? lang, languages, onSaved: reload, onPending: pending.add })
  const st = flow.state
  const desktop = useMedia('(min-width: 1024px)')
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
  // A used or expired pairing QR lands on "/app?pair=expired": say so, or the phone
  // would quietly use its own register and the laptop would never see her visits.
  const [pairExpired, setPairExpired] = useState(() => {
    let flagged = false
    try {
      flagged = window.sessionStorage.getItem(PAIR_EXPIRED_KEY) === '1'
      window.sessionStorage.removeItem(PAIR_EXPIRED_KEY)
    } catch {
      /* no storage */
    }
    return flagged || params.get('pair') === 'expired'
  })
  useEffect(() => {
    if (params.get('pair') === 'expired') setParams({}, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The orb held on People / a Person page lands on "/app?listen=1[&person=id]": listen at once.
  const listenNow = params.get('listen') === '1'
  useEffect(() => {
    if (!listenNow) return
    const person = Number(params.get('person')) || null
    setParams({}, { replace: true })
    if (speechOk) flow.listenNow(person)
  }, [listenNow]) // eslint-disable-line react-hooks/exhaustive-deps
  // "Skip" in onboarding lands on "/app?samples=1": a visitor trying it from the
  // landing page sees the samples at once (on desktop they are always in view).
  const samplesFirst = params.get('samples') === '1'
  useEffect(() => {
    if (!samplesFirst) return
    setParams({}, { replace: true })
    if (!desktop) setSamplesOpen(true)
  }, [samplesFirst]) // eslint-disable-line react-hooks/exhaustive-deps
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
  // People, not rows: someone with a red visit today may still have an open due item.
  const riskCount = new Set([
    ...(data?.items.filter((i) => i.high_risk).map((i) => i.beneficiary_id) ?? []),
    ...attention.filter((v) => v.high_risk).map((v) => v.beneficiary_id),
  ]).size
  const pickSample = (s: { text: string; lang: string }) => flow.submit(s.text, 'sample', s.lang)
  // Messages never push the page: they go in the toast layer (see components/Toast.tsx).
  const [voiceHelp, setVoiceHelp] = useState(false)
  const [hideLoadError, setHideLoadError] = useState(false)
  useEffect(() => setHideLoadError(false), [error])

  // On a laptop: hold Space anywhere to talk (also to answer an open card), Esc cancels.
  useSpaceToTalk({
    press: flow.pressMic, release: flow.releaseMic, cancel: flow.cancelMic,
    enabled: speechOk && !samplesOpen, overButtons: cardOpen,
  })

  const mic = (variant: 'bar' | 'panel') => (
    <MicButton
      variant={variant}
      listening={st.phase === 'listening'}
      busy={busy}
      speaking={flow.speaking}
      saved={st.phase === 'saved' && !!st.saved}
      disabled={!speechOk}
      level={flow.level}
      interim={flow.interim}
      label={micLabel}
      onPress={flow.pressMic}
      onRelease={flow.releaseMic}
      tapping={st.tap}
      onStop={flow.stopMic}
    />
  )

  return (
    <div className="min-h-dvh bg-paper pb-40 lg:pb-10" lang={lang}>
      {/* While a sheet is open, the page behind it is inert: no focus, hidden from screen readers. */}
      <div inert={cardOpen || samplesOpen}>
      {/* The orb comes after every due card in the page; this first stop jumps straight to it. */}
      <button
        type="button"
        onClick={() => (document.querySelector('[data-testid=mic-button]') as HTMLElement | null)?.focus()}
        className="sr-only z-50 rounded-full bg-ink px-5 py-3 text-small font-semibold text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
        data-testid="skip-to-speak"
      >
        {t('skip_to_speak')}
      </button>
      {/* A blank line until her profile loads, so the header keeps its height. */}
      <Header subtitle={profile ? `${profile.name} · ${profile.village}` : '\u00a0'} />

      <div className="mx-auto max-w-md px-4 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:px-8">
        <main className="min-w-0 pt-5">
          {/* Reserved from the first paint (speech support is known at once), so nothing moves. */}
          {!speechSupported() && <NoVoiceChip lang={lang} show={!speechOk} open={voiceHelp} onToggle={() => setVoiceHelp((v) => !v)} />}

          <div className="mt-2">
            {/* The line is there from the first paint (empty while loading), so the heading never moves. */}
            <p className="text-caption text-mute">
              {data ? `${profile ? `${t('ob_hello')}, ${profile.name} · ` : ''}${formatDate(data.date, lang, true)}` : '\u00a0'}
            </p>
            <h1 className="font-display mt-1 text-[36px] leading-[1.05] text-ink lg:text-[44px]">{t('today_title')}</h1>
          </div>

          {data ? (
            <div className="mt-5">
              <TodaySummary done={data.visited.length} total={data.items.length + data.visited.length} due={data.items.length} risk={riskCount} />
            </div>
          ) : (
            loading && <div className="mt-5"><SkeletonSummary /></div>
          )}

          {/* Quick actions: a sample (no microphone needed) and the tomorrow question */}
          {/* Scrolls sideways on a phone: the right edge fades so a cut-off chip reads as "more". */}
          <div className="-mx-4 mt-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)] lg:[mask-image:none]">
            {!desktop && (
              <Chip onClick={() => setSamplesOpen(true)} data-coach="samples" className="border-ink">
                <ListIcon className="h-4 w-4" /> {t('try_sample')}
              </Chip>
            )}
            <Chip disabled={busy} onClick={() => flow.submit(t('ask_tomorrow_q'), 'sample', lang)} data-testid="ask-tomorrow">
              <QuestionIcon className="h-4 w-4" />
              {plain(t('ask_tomorrow_q'))}
            </Chip>
            <Chip disabled={busy} onClick={() => flow.submit(t('ask_incentive_q'), 'sample', lang)} data-testid="ask-incentive">
              <RupeeIcon className="h-4 w-4" />
              {plain(t('ask_incentive_q'))}
            </Chip>
          </div>

          <div className="mt-5">
            {st.ask && <AskAnswer result={st.ask} onClose={flow.reset} speaking={flow.speaking} />}

            {/* Tall enough to keep what sits below the list (typing, footer) off screen until the
                real cards arrive, so they never jump when the list fills in. */}
            {loading && !data && <div className="min-h-[100svh]"><SkeletonCards count={4} label={t('loading')} /></div>}
            {error && !data && (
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
                {shownReplies.length > 0 && (
                  <section className="mb-6" aria-label={t('anm_replied')}>
                    <ul className="flex flex-col gap-2.5">
                      {shownReplies.map((r) => <ReplyCard key={r.id} reply={r} onDone={markHeard} />)}
                    </ul>
                  </section>
                )}
                {attention.length > 0 && (
                  <section className="mb-6">
                    <h2 className="mb-2.5 text-[13.5px] font-semibold text-ink-2">{t('sec_attention')}</h2>
                    <ul className="flex flex-col gap-2.5">
                      {attention.map((v) => <VisitedCard key={v.visit_id} item={v} onChanged={reload} />)}
                    </ul>
                  </section>
                )}
                <section>
                  <h2 className="mb-2.5 text-[13.5px] font-semibold text-ink-2">{t('sec_due')}</h2>
                  {data.items.length === 0 ? (
                    <EmptyState title={t('nothing_due')} />
                  ) : (
                    <Rise as="ul" targets="children" className="flex flex-col gap-2.5" data-testid="due-list" data-coach="cards">
                      {data.items.map((item) => <DueCard key={item.due_id} item={item} onChanged={reload} />)}
                    </Rise>
                  )}
                </section>
                {done.length > 0 && (
                  <section className="mt-6">
                    <h2 className="mb-2.5 text-[13.5px] font-semibold text-ink-2">{t('visited_today')}</h2>
                    <ul className="flex flex-col gap-2.5">
                      {done.map((v) => <VisitedCard key={v.visit_id} item={v} onChanged={reload} />)}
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
                  <SamplesList disabled={busy} languages={languages} onPick={pickSample} />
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
          hearing={st.hearing}
          transcript={st.transcript}
          speaking={flow.speaking}
          said={flow.said}
          registers={st.saved?.registers_updated}
          learned={st.saved?.learned}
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

      {!desktop && !cardOpen && <AppNav center={mic('bar')} />}
      {!cardOpen && (
        <ToastLayer dock={!desktop}>
          <FlowNotice state={st} onSwitchLang={flow.setLang} onDismiss={flow.reset} />
          {voiceHelp && !speechOk && <NoVoiceToast lang={lang} where="today" onClose={() => setVoiceHelp(false)} />}
          {pairExpired && (
            <Toast lang={lang} tone="wait" onDismiss={() => setPairExpired(false)} testId="pair-expired">
              {t('pair_expired')}
            </Toast>
          )}
          {error && data && !hideLoadError && (
            <Toast
              lang={lang}
              onDismiss={() => setHideLoadError(true)}
              testId="load-error"
              action={
                <button type="button" onClick={reload} className="press min-h-11 rounded-full bg-ink px-5 text-[15px] font-medium text-paper">
                  {t('retry')}
                </button>
              }
            >
              {t('error_api')}
            </Toast>
          )}
        </ToastLayer>
      )}
      <Coach ready={!!data && !cardOpen && !samplesOpen && st.phase === 'idle' && !practice} />
      {!desktop && <SamplesSheet open={samplesOpen} onClose={() => setSamplesOpen(false)} onPick={pickSample} disabled={busy} languages={languages} />}
    </div>
  )
}
