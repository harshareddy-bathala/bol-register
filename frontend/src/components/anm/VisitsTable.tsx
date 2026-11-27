import { Link } from 'react-router'
import type { AnmVisit } from '../../api/types'
import { useMedia } from '../../lib/useMedia'
import Figure from '../illustrations/Figure'
import Tag from '../Tag'
import { dateText, en, medsText, signsText } from './labels'

const HEAD = ['Date', 'Beneficiary', 'Village', 'Type', 'BP', 'Month', 'Medicines', 'Danger signs', 'Next date', 'High risk', 'Confirmed']

// A 3 px status edge on the row's first cell: red = high risk, amber = not confirmed.
const marker = (v: AnmVisit) => (v.high_risk ? 'shadow-[inset_3px_0_0_var(--risk)]' : !v.confirmed ? 'shadow-[inset_3px_0_0_var(--wait)]' : '')
const bp = (v: AnmVisit) => (v.bp_sys != null ? `${v.bp_sys}/${v.bp_dia ?? '?'}` : '')

// Every visit, newest first. High-risk rows carry a red marker, unconfirmed amber.
// A table from 768 px; stacked cards on a phone.
export default function VisitsTable({ rows }: { rows: AnmVisit[] }) {
  const wide = useMedia('(min-width: 768px)')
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
              <Link to={`/anm/register/${v.beneficiary_id}`} className="text-[17px] font-semibold text-ink underline-offset-4 hover:underline">
                {v.name_latin}
              </Link>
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
            {HEAD.map((h, i) => <th key={h} scope="col" className={`py-3 pr-3 font-medium ${i === 0 ? 'pl-4' : 'pl-3'}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((v) => (
            <tr key={v.visit_id} className="align-top hover:bg-paper" data-testid="visit-row" data-high-risk={v.high_risk}>
              <td className={`whitespace-nowrap py-3 pl-4 pr-3 text-ink-2 ${marker(v)}`}>{dateText(v.visit_date)}</td>
              <td className="px-3 py-3">
                <Link to={`/anm/register/${v.beneficiary_id}`} className="font-semibold text-ink underline-offset-4 hover:underline">
                  {v.name_latin}
                </Link>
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
