// What the landing phones' confirm sheet shows: the scripted golden visit.
import type { ReactNode } from 'react'
import { tr } from '../../i18n'
import { AlertIcon, CalendarIcon, DropIcon, HeartIcon, PersonIcon, PillIcon, PregnantIcon, ScaleIcon } from '../icons'
import { demoFor, NAMES, type DemoLang } from './demoScript'

export interface CardRow {
  key: string
  icon: ReactNode
  label: string
  value: string
  risk?: boolean
}

export interface CardView {
  readback: string
  risk: string | null // the red banner's text, when high risk
  rows: CardRow[]
}

const I = 'h-3 w-3'
const ICONS: Record<string, ReactNode> = {
  pregnancy_month: <PregnantIcon className={I} />, bp: <HeartIcon className={I} />, weight_kg: <ScaleIcon className={I} />,
  hb: <DropIcon className={I} />, medicines: <PillIcon className={I} />, danger_signs: <AlertIcon className={I} />,
  next_visit_date: <CalendarIcon className={I} />,
}

/** The scripted golden visit (Lakshmi, 8 months, BP 130/90). */
export function demoView(lang: DemoLang): CardView {
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)
  const demo = demoFor(lang)
  return {
    readback: demo.readback,
    risk: demo.risk,
    rows: [
      { key: 'person', icon: <PersonIcon className={I} />, label: t('field.person'), value: `${NAMES.lakshmi[lang]} · ${t('relation.wife_of', { name: NAMES.ramesh[lang] })}` },
      { key: 'pregnancy_month', icon: ICONS.pregnancy_month, label: t('field.pregnancy_month'), value: t('months_n', { n: 8 }) },
      { key: 'bp', icon: ICONS.bp, label: t('field.bp'), value: '130/90', risk: true },
      { key: 'medicines', icon: ICONS.medicines, label: t('field.medicines'), value: `${t('meds.IFA')} — ${t('given')}` },
      { key: 'next_visit_date', icon: ICONS.next_visit_date, label: t('field.next_visit_date'), value: demo.nextDate },
    ],
  }
}
