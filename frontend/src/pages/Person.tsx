// Person: who she is, risk reasons, next due, and a hairline timeline of visits.
// The name morphs in from the card she tapped (View Transitions).
import { Rise } from 'cube-motion/react'
import { useParams } from 'react-router'
import { api, ApiError } from '../api/client'
import type { VisitRecord } from '../api/types'
import { useFetch } from '../api/useFetch'
import AppNav from '../components/AppNav'
import Footer from '../components/Footer'
import { fieldLines, formatDate, nameIn, relationText } from '../components/format'
import Header from '../components/Header'
import BpTrend from '../components/person/BpTrend'
import PregnancyBar from '../components/person/PregnancyBar'
import { AlertIcon, CalendarIcon } from '../components/icons'
import Tag from '../components/Tag'
import EmptyState from '../components/ui/EmptyState'
import { SkeletonCards } from '../components/ui/Skeleton'
import MorphLink from '../lib/MorphLink'
import { useT } from '../i18n'

function visitLines(v: VisitRecord, lang: string) {
  const f = (value: unknown) => (value == null ? undefined : { value, source_text: '', confidence: 1 })
  return fieldLines(
    {
      pregnancy_month: f(v.pregnancy_month) as never,
      bp: (v.bp_sys != null ? f({ sys: v.bp_sys, dia: v.bp_dia }) : undefined) as never,
      weight_kg: f(v.weight_kg) as never,
      medicines: f(v.medicines) as never,
      danger_signs: f(v.danger_signs) as never,
      next_visit_date: f(v.next_visit_date) as never,
    },
    lang,
  )
}

export default function Person() {
  const { id } = useParams()
  const { t, lang } = useT()
  // "/app/person/abc" never reaches the server; a 404 (or 422) is "not found", not a network error.
  const { data, error } = useFetch(() =>
    /^\d+$/.test(id ?? '') ? api.person(Number(id), lang) : Promise.reject(new ApiError(404, 'not_found')),
  )
  const notFound = error instanceof ApiError && (error.status === 404 || error.status === 422)
  const b = data?.beneficiary

  return (
    <div className="min-h-dvh bg-paper pb-40 lg:pb-10" lang={lang}>
      <Header back={{ to: '/app', label: t('back') }} />
      <main className="mx-auto max-w-md px-4 pt-6 lg:grid lg:max-w-6xl lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-12 lg:px-8">
        {notFound && (
          <div className="lg:col-span-2" data-testid="person-not-found">
            <h1 className="sr-only">{t('person_not_found')}</h1>
            <EmptyState
              figure="basket"
              title={t('person_not_found')}
              text={t('person_not_found_hint')}
              action={
                <MorphLink to="/app/people" className="press inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-medium text-paper">
                  {t('see_people')}
                </MorphLink>
              }
            />
          </div>
        )}
        {error && !notFound && <p className="mt-4 text-risk">{t('error_api')}</p>}
        {/* While she loads: a placeholder tall enough to keep the footer off screen, so it never jumps. */}
        {!data && !error && (
          <div className="min-h-[100svh] lg:col-span-2">
            <SkeletonCards count={3} label={t('loading')} />
          </div>
        )}
        {b && data && (
          <>
            <section className="lg:sticky lg:top-24 lg:self-start">
              <h1 className="text-[34px] font-semibold leading-[1.3] text-ink" style={{ viewTransitionName: "person-name" }}>
                {nameIn(lang, b.name_native, b.name_latin, b.name_display)[0]}
              </h1>
              {nameIn(lang, b.name_native, b.name_latin, b.name_display)[1] && <p className="mt-1 text-[15px] text-mute">{nameIn(lang, b.name_native, b.name_latin, b.name_display)[1]}</p>}
              <p className="mt-2 text-[16px] text-ink-2">
                {[relationText(lang, b.relation_type, b.relation_name, b.relation_name_native, b.relation_display), b.village].filter(Boolean).join(' · ')}
              </p>

              {b.high_risk && (
                <div className="mt-4 rounded-[20px] border border-risk-line bg-risk-bg p-4">
                  <p className="flex items-center gap-2 text-[15px] font-semibold text-risk">
                    <AlertIcon className="h-5 w-5" /> {t('high_risk')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {b.risk_reasons.map((r) => <Tag key={r} tone="risk-soft">{t(`risk.${r}`)}</Tag>)}
                  </div>
                </div>
              )}
              {b.category === 'pregnant' && (data.visits.find((v) => v.pregnancy_month)?.pregnancy_month ?? b.pregnancy_month_at_registration) && (
                <PregnancyBar lang={lang} month={(data.visits.find((v) => v.pregnancy_month)?.pregnancy_month ?? b.pregnancy_month_at_registration)!} />
              )}
              <BpTrend visits={data.visits} lang={lang} />
              {data.due_items[0] && (
                <div className="mt-3 flex items-center gap-3 rounded-[20px] border border-line bg-surface p-4">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-sunk">
                    <CalendarIcon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-[12.5px] text-mute">{t('next_due')}</span>
                    <span className="block text-[16px] font-semibold text-ink">
                      {formatDate(data.due_items[0].due_date, lang, true)} · {t(`kind.${data.due_items[0].kind}`)}
                    </span>
                  </span>
                </div>
              )}
            </section>

            <section className="mt-8 lg:mt-0">
              <h2 className="font-display mb-4 text-[26px] text-ink">{t('visits')}</h2>
              {data.visits.length === 0 && <p className="text-mute">{t('no_visits')}</p>}
              <Rise as="ol" targets="children" className="relative flex flex-col gap-4 border-l border-line pl-6" data-testid="timeline">
                {data.visits.map((v) => (
                  <li key={v.id} className="relative">
                    <span
                      className={`absolute -left-[29.5px] top-5 h-3 w-3 rounded-full border-2 border-paper ${v.high_risk ? 'bg-risk' : !v.confirmed ? 'bg-wait' : 'bg-ink'}`}
                      aria-hidden
                    />
                    <div className={`rounded-[20px] border p-4 ${v.high_risk ? 'border-risk-line bg-risk-bg' : !v.confirmed ? 'border-wait-line bg-wait-bg' : 'border-line bg-surface'}`}>
                      <p className="flex flex-wrap items-center justify-between gap-2 text-[13.5px] font-medium text-ink-2">
                        <span>{formatDate(v.visit_date, lang)} · {t(`kind.${v.visit_type}`)}</span>
                        <span className="flex gap-1.5">
                          {v.high_risk && <Tag tone="risk">{t('high_risk')}</Tag>}
                          {!v.confirmed && <Tag tone="wait">{t('draft')}</Tag>}
                        </span>
                      </p>
                      <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14.5px]">
                        {visitLines(v, lang).map(([k, text]) => (
                          <div key={k} className="contents">
                            <dt className="text-mute">{t(`field.${k}`)}</dt>
                            <dd className={`nums ${k === 'danger_signs' ? 'font-semibold text-risk' : 'text-ink'}`}>{text}</dd>
                          </div>
                        ))}
                      </dl>
                      {v.transcript && v.transcript !== '(sample data)' && (
                        <p className="mt-3 border-t border-line pt-3 text-[13px] italic leading-relaxed text-mute">“{v.transcript}”</p>
                      )}
                    </div>
                  </li>
                ))}
              </Rise>
            </section>
          </>
        )}
      </main>
      <Footer />
      <AppNav personId={Number(id) || undefined} />
    </div>
  )
}
