// What the hero phone's confirm sheet shows: the scripted golden visit, or the
// real result of a visit the visitor said (or typed) herself (POST /api/demo/parse).
import type { ReactNode } from 'react'
import type { ParseResult } from '../../api/types'
import { tr } from '../../i18n'
import { fieldLines, nameIn, relationText } from '../format'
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

/** Who the parser thinks it is: the one match, the namesakes, or the name it heard. */
function personText(r: ParseResult, lang: string): string {
  const p = r.fields.person?.value
  if (p?.name_native || p?.name_latin) {
    const rel = relationText(lang, p.relation_type, p.relation_name, p.relation_name_native, p.relation_display)
    return [nameIn(lang, p.name_native, p.name_latin, p.name_display)[0], rel].filter(Boolean).join(' · ')
  }
  const c = r.beneficiary_candidates
  if (c.length) {
    const rels = c.map((x) => relationText(lang, x.relation_type, x.relation_name, x.relation_name_native, x.relation_display)).filter(Boolean)
    return `${nameIn(lang, c[0].name_native, c[0].name_latin, c[0].name_display)[0]}${rels.length > 1 ? ` · ${rels.join(' / ')}` : ''} ?`
  }
  return r.fields.person?.source_text ? `${r.fields.person.source_text} ?` : '?'
}

/** The real result, shown on the same sheet. */
export function resultView(r: ParseResult, lang: string): CardView {
  const t = (k: string) => tr(lang, k)
  const lines = fieldLines(r.fields, lang)
  const rows: CardRow[] = lines.map(([key, value]) => ({
    key, icon: ICONS[key], label: t(`field.${key}`), value,
    risk: key === 'danger_signs' || (key === 'bp' && r.risk_reasons.includes('bp_high')),
  }))
  if (lines.length || r.fields.person) rows.unshift({ key: 'person', icon: <PersonIcon className={I} />, label: t('field.person'), value: personText(r, lang) })
  // Nothing understood: the app's own "please say it again", never a blank sheet.
  const readback = r.readback || r.prompt || t('noisy')
  return { readback, risk: r.high_risk ? r.risk_text || t('high_risk') : null, rows }
}
