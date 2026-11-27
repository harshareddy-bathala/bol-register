// Person: timeline of visits, next due, risk reasons.
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import type { VisitRecord } from '../api/types'
import { useFetch } from '../api/useFetch'
import Footer from '../components/Footer'
import { fieldLines, formatDate, nameIn, relationText } from '../components/format'
import Header from '../components/Header'
import { AlertIcon, CalendarIcon } from '../components/icons'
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
  const { data, error } = useFetch(() => api.person(Number(id)))

  return (
    <div className="min-h-dvh bg-slate-100 pb-10">
      <Header />
      <main className="mx-auto max-w-md px-4 pt-4">
        <Link to="/" className="inline-flex min-h-12 items-center text-teal-800 underline">
          ← {t('back')}
        </Link>
        {error && <p className="mt-4 text-red-700">{t('error_api')}</p>}
        {data && (
          <>
            <section className={`mt-2 rounded-2xl border-2 bg-white p-4 ${data.beneficiary.high_risk ? 'border-red-600' : 'border-slate-200'}`}>
              <h1 className="text-2xl font-bold text-slate-900">
                {nameIn(lang, data.beneficiary.name_native, data.beneficiary.name_latin)[0]}{' '}
                <span className="text-base font-normal text-slate-600">{nameIn(lang, data.beneficiary.name_native, data.beneficiary.name_latin)[1]}</span>
              </h1>
              <p className="text-slate-700">
                {relationText(lang, data.beneficiary.relation_type, data.beneficiary.relation_name, data.beneficiary.relation_name_native)} ·{' '}
                {data.beneficiary.village}
              </p>
              {data.beneficiary.high_risk && (
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <AlertIcon className="h-5 w-5 text-red-600" />
                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{t('high_risk')}</span>
                  {data.beneficiary.risk_reasons.map((r) => (
                    <span key={r} className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">{t(`risk.${r}`)}</span>
                  ))}
                </div>
              )}
              {data.due_items[0] && (
                <p className="mt-3 flex items-center gap-2 font-semibold text-teal-800">
                  <CalendarIcon className="h-5 w-5" />
                  {t('next_due')}: {formatDate(data.due_items[0].due_date, lang, true)} · {t(`kind.${data.due_items[0].kind}`)}
                </p>
              )}
            </section>

            <h2 className="mb-2 mt-5 text-lg font-semibold text-slate-800">{t('visits')}</h2>
            {data.visits.length === 0 && <p className="text-slate-600">{t('no_visits')}</p>}
            <ol className="flex flex-col gap-3" data-testid="timeline">
              {data.visits.map((v) => (
                <li key={v.id} className={`rounded-2xl border-2 bg-white p-3 ${v.high_risk ? 'border-red-500' : !v.confirmed ? 'border-amber-400' : 'border-slate-200'}`}>
                  <p className="flex items-center justify-between text-sm font-semibold text-slate-600">
                    <span>{formatDate(v.visit_date, lang)} · {t(`kind.${v.visit_type}`)}</span>
                    {!v.confirmed && <span className="rounded-full bg-amber-200 px-2 text-xs text-amber-900">{t('draft')}</span>}
                  </p>
                  <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                    {visitLines(v, lang).map(([k, text]) => (
                      <div key={k} className="contents">
                        <dt className="text-slate-600">{t(`field.${k}`)}</dt>
                        <dd className={k === 'danger_signs' ? 'font-semibold text-red-700' : 'text-slate-900'}>{text}</dd>
                      </div>
                    ))}
                  </dl>
                  {v.transcript && v.transcript !== '(sample data)' && <p className="mt-2 text-xs text-slate-600">“{v.transcript}”</p>}
                </li>
              ))}
            </ol>
          </>
        )}
        <Footer />
      </main>
    </div>
  )
}
