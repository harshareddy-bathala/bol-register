import { useState } from 'react'
import { api } from '../api/client'
import type { DueItem } from '../api/types'
import { useT } from '../i18n'
import { nameIn, relationText } from './format'
import { AlertIcon, ClockIcon, KindIcon } from './icons'
import PersonCard from './PersonCard'
import Tag from './Tag'

const localISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// One house on the Today list. Red = high risk, amber = overdue.
// "Not today" moves it (not at home -> tomorrow, or a picked day); only a visit closes it.
export default function DueCard({ item, onChanged }: { item: DueItem; onChanged?: () => void }) {
  const { t, lang } = useT()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const move = async (body: { not_home?: boolean; due_date?: string }) => {
    setBusy(true)
    try {
      await api.moveDue(item.due_id, body)
      onChanged?.()
    } catch {
      setBusy(false)
    }
  }
  const btn = 'press inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[14px] font-semibold disabled:opacity-50'
  const actions = !onChanged ? undefined : !open ? (
    <button type="button" onClick={() => setOpen(true)} className={`${btn} border border-line text-ink-2`} data-testid="due-not-today">
      {t('due_move.open')}
    </button>
  ) : (
    <div className="flex flex-1 flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => void move({ not_home: true })} className={`${btn} bg-ink text-paper`} data-testid="due-tomorrow">
        {t('due_move.tomorrow')}
      </button>
      <label className={`${btn} relative border border-line-strong text-ink`}>
        {t('due_move.pick')}
        <input
          type="date"
          min={localISO(new Date(Date.now() + 86400000))}
          disabled={busy}
          onChange={(e) => e.target.value && void move({ due_date: e.target.value })}
          className="absolute inset-0 cursor-pointer opacity-0"
          data-testid="due-pick"
        />
      </label>
      <button type="button" onClick={() => setOpen(false)} className={`${btn} text-ink-2`}>
        {t('due_move.cancel')}
      </button>
    </div>
  )
  const [name, also] = nameIn(lang, item.name_native, item.name_latin, item.name_display)
  const tone = item.high_risk ? 'risk' : item.overdue ? 'wait' : 'plain'
  const relation = relationText(lang, item.relation_type, item.relation_name, item.relation_name_native, item.relation_display)
  return (
    <PersonCard
      to={`/app/person/${item.beneficiary_id}`}
      personId={item.beneficiary_id}
      tone={tone}
      testId="due-card"
      actions={actions}
      highRisk={item.high_risk}
      icon={item.high_risk ? <AlertIcon className="h-5 w-5" /> : item.overdue ? <ClockIcon className="h-5 w-5" /> : <KindIcon kind={item.kind} className="h-5 w-5" />}
      name={name}
      also={also}
      meta={[relation, item.village].filter(Boolean).join(' · ')}
      tags={
        <>
          {item.high_risk && <Tag tone="risk">{t('high_risk')}</Tag>}
          {item.high_risk && item.risk_reasons.map((r) => <Tag key={r} tone="risk-soft">{t(`risk.${r}`)}</Tag>)}
          {item.overdue && <Tag tone="wait">{t('overdue', { n: item.days_overdue })}</Tag>}
          <Tag>{t(`kind.${item.kind}`)}</Tag>
        </>
      }
    />
  )
}
