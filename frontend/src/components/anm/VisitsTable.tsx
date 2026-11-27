import { Link } from 'react-router'
import type { AnmVisit } from '../../api/types'
import { dateText, en, medsText, signsText } from './labels'

const HEAD = ['Date', 'Beneficiary', 'Village', 'Type', 'BP', 'Month', 'Medicines', 'Danger signs', 'Next date', 'High risk', 'Confirmed']

// Every visit, newest first. High-risk rows are red; unconfirmed rows amber.
export default function VisitsTable({ rows }: { rows: AnmVisit[] }) {
  if (rows.length === 0) return <p className="rounded-xl bg-white p-6 text-center text-slate-600">No visits match these filters.</p>
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full min-w-[960px] text-left text-sm" data-testid="visits-table">
        <thead className="sticky top-0 bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
          <tr>{HEAD.map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((v) => (
            <tr
              key={v.visit_id}
              className={v.high_risk ? 'bg-red-50' : !v.confirmed ? 'bg-amber-50' : ''}
              data-testid="visit-row"
              data-high-risk={v.high_risk}
            >
              <td className="whitespace-nowrap px-3 py-2">{dateText(v.visit_date)}</td>
              <td className="px-3 py-2">
                <Link to={`/anm/register/${v.beneficiary_id}`} className="font-semibold text-teal-800 underline-offset-2 hover:underline">
                  {v.name_latin}
                </Link>
                {v.name_native !== v.name_latin && <span className="ml-1 text-slate-600">{v.name_native}</span>}
                {v.relation && <span className="block text-xs text-slate-600">{v.relation}</span>}
              </td>
              <td className="px-3 py-2">{v.village}</td>
              <td className="px-3 py-2">{en(`kind.${v.visit_type}`)}</td>
              <td className={`whitespace-nowrap px-3 py-2 font-mono ${v.risk_reasons.includes('bp_high') ? 'font-bold text-red-700' : ''}`}>
                {v.bp_sys != null ? `${v.bp_sys}/${v.bp_dia ?? '?'}` : ''}
              </td>
              <td className="px-3 py-2">{v.pregnancy_month ?? ''}</td>
              <td className="px-3 py-2">{medsText(v.medicines)}</td>
              <td className="px-3 py-2 font-semibold text-red-700">{signsText(v.danger_signs)}</td>
              <td className="whitespace-nowrap px-3 py-2">{dateText(v.next_visit_date)}</td>
              <td className="px-3 py-2">
                {v.high_risk ? <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Yes</span> : 'No'}
              </td>
              <td className="px-3 py-2">
                {v.confirmed ? 'Yes' : <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">Not confirmed</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
