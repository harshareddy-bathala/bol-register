import { useMemo, useState } from 'react'
import type { AnmVisit } from '../../api/types'
import { useMedia } from '../../lib/useMedia'
import Figure from '../illustrations/Figure'
import Tag from '../Tag'
import { dateText, en, medsText, signsText } from './labels'

type SortKey = 'date' | 'name' | 'village' | 'bp' | 'month'
const HEAD: [string, SortKey | null][] = [
  ['Date', 'date'], ['Beneficiary', 'name'], ['Village', 'village'], ['Type', null], ['BP', 'bp'], ['Month', 'month'],
  ['Medicines', null], ['Danger signs', null], ['Next date', null], ['High risk', null], ['Confirmed', null],
]
const KEY: Record<SortKey, (v: AnmVisit) => string | number> = {
  date: (v) => v.visit_date + String(v.visit_id).padStart(8, '0'),
  name: (v) => v.name_latin.toLowerCase(),
  village: (v) => v.village.toLowerCase(),
  bp: (v) => v.bp_sys ?? -1,
  month: (v) => v.pregnancy_month ?? -1,
}

// A 3 px status edge on the row's first cell: red = high risk, amber = not confirmed.
const marker = (v: AnmVisit) => (v.high_risk ? 'shadow-[inset_3px_0_0_var(--risk)]' : !v.confirmed ? 'shadow-[inset_3px_0_0_var(--wait)]' : '')
const bp = (v: AnmVisit) => (v.bp_sys != null ? `${v.bp_sys}/${v.bp_dia ?? '?'}` : '')

// Every visit, newest first (any column header sorts). High-risk rows carry a
// red marker, unconfirmed amber. A name opens the quick look. A table from
// 768 px; stacked cards on a phone. `query` filters by name or village.
export default function VisitsTable({ rows: all, query = '', onOpen }: { rows: AnmVisit[]; query?: string; onOpen: (id: number) => void }) {
  const wide = useMedia('(min-width: 768px)')
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'date', desc: true })
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const hit = q ? all.filter((v) => [v.name_latin, v.name_native, v.village, v.relation].some((x) => x.toLowerCase().includes(q))) : all
    const k = KEY[sort.key]
    return [...hit].sort((a, b) => {
      const x = k(a)
      const y = k(b)
      return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1)
    })
  }, [all, query, sort])
  const nameButton = (v: AnmVisit, cls: string) => (
    <button type="button" onClick={() => onOpen(v.beneficiary_id)} className={`relative text-left underline-offset-4 before:absolute before:-inset-y-[9px] before:inset-x-0 before:content-[''] hover:underline ${cls}`}>
      {v.name_latin}
    </button>
  )
  if (rows.length === 0) {
    return (
      <div className="rounded-[24px] border border-line bg-surface px-6 pb-6 text-center">
        <Figure name="basket" label="No visits" className="mx-auto max-w-[240px]" />
        <p className="text-ink-2">No visits match these filters.</p>
      </div>
    )
  }
  if (!wide) {
    return (
      <ul className="flex flex-col gap-2.5" data-testid="visits-table">
        {rows.map((v) => (
          <li
            key={v.visit_id}
            data-testid="visit-row"
            data-high-risk={v.high_risk}
            className={`rounded-[20px] border p-4 ${v.high_risk ? 'border-risk-line bg-risk-bg' : !v.confirmed ? 'border-wait-line bg-wait-bg' : 'border-line bg-surface'}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              {nameButton(v, 'text-[17px] font-semibold text-ink')}
              <span className="text-[13px] text-mute">{dateText(v.visit_date)}</span>
            </div>
            <p className="text-[13.5px] text-ink-2">{[v.relation, v.village, en(`kind.${v.visit_type}`)].filter(Boolean).join(' · ')}</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[14px]">
              {bp(v) && <><dt className="text-mute">BP</dt><dd className={`nums ${v.risk_reasons.includes('bp_high') ? 'font-semibold text-risk' : ''}`}>{bp(v)}</dd></>}
              {v.pregnancy_month != null && <><dt className="text-mute">Month</dt><dd>{v.pregnancy_month}</dd></>}
              {v.medicines.length > 0 && <><dt className="text-mute">Medicines</dt><dd>{medsText(v.medicines)}</dd></>}
              {v.danger_signs.length > 0 && <><dt className="text-mute">Danger</dt><dd className="font-semibold text-risk">{signsText(v.danger_signs)}</dd></>}
              {v.next_visit_date && <><dt className="text-mute">Next</dt><dd>{dateText(v.next_visit_date)}</dd></>}
            </dl>
            <div className="mt-2 flex gap-1.5">
              {v.high_risk && <Tag tone="risk">High risk</Tag>}
              {!v.confirmed && <Tag tone="wait">Not confirmed</Tag>}
            </div>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="overflow-x-auto rounded-[24px] border border-line bg-surface">
      <table className="w-full min-w-[980px] text-left text-[14px]" data-testid="visits-table">
        <thead className="sticky top-0 border-b border-line bg-surface text-[12.5px] text-mute">
          <tr>
            {HEAD.map(([h, key], i) => (
              <th
                key={h}
                scope="col"
                aria-sort={key && sort.key === key ? (sort.desc ? 'descending' : 'ascending') : undefined}
                className={`py-1.5 pr-3 font-medium ${i === 0 ? 'pl-2' : 'pl-1'}`}
              >
                {key ? (
                  <button
                    type="button"
                    onClick={() => setSort((s0) => ({ key, desc: s0.key === key ? !s0.desc : key === 'date' || key === 'bp' }))}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-full px-2 hover:bg-sunk ${sort.key === key ? 'text-ink' : ''}`}
                  >
                    {h} <span aria-hidden className="text-[10px]">{sort.key === key ? (sort.desc ? '▼' : '▲') : '↕'}</span>
                  </button>
                ) : (
                  <span className="px-2">{h}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((v) => (
            <tr key={v.visit_id} className="align-top hover:bg-paper" data-testid="visit-row" data-high-risk={v.high_risk}>
              <td className={`whitespace-nowrap py-3 pl-4 pr-3 text-ink-2 ${marker(v)}`}>{dateText(v.visit_date)}</td>
              <td className="px-3 py-3">
                {nameButton(v, 'font-semibold text-ink')}
                {v.name_native !== v.name_latin && <span className="ml-1.5 text-mute">{v.name_native}</span>}
                {v.relation && <span className="block text-[12.5px] text-mute">{v.relation}</span>}
              </td>
              <td className="px-3 py-3 text-ink-2">{v.village}</td>
              <td className="px-3 py-3 text-ink-2">{en(`kind.${v.visit_type}`)}</td>
              <td className={`nums whitespace-nowrap px-3 py-3 ${v.risk_reasons.includes('bp_high') ? 'font-semibold text-risk' : 'text-ink'}`}>{bp(v)}</td>
              <td className="nums px-3 py-3">{v.pregnancy_month ?? ''}</td>
              <td className="px-3 py-3 text-ink-2">{medsText(v.medicines)}</td>
              <td className="px-3 py-3 font-medium text-risk">{signsText(v.danger_signs)}</td>
              <td className="whitespace-nowrap px-3 py-3 text-ink-2">{dateText(v.next_visit_date)}</td>
              <td className="px-3 py-3">{v.high_risk ? <Tag tone="risk">Yes</Tag> : <span className="text-mute">No</span>}</td>
              <td className="px-3 py-3">{v.confirmed ? <span className="text-ink-2">Yes</span> : <Tag tone="wait">Not confirmed</Tag>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
