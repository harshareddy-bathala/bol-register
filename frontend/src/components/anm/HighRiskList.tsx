import { Link } from 'react-router'
import type { HighRiskRow } from '../../api/types'
import { AlertIcon } from '../icons'
import { dateText, en } from './labels'

// High-risk mothers at the top of the ANM dashboard, most recently flagged first.
export default function HighRiskList({ rows }: { rows: HighRiskRow[] }) {
  return (
    <section aria-labelledby="hr-title" className="rounded-2xl border-2 border-red-600 bg-white p-4" data-testid="high-risk-list">
      <h2 id="hr-title" className="flex items-center gap-2 text-lg font-bold text-red-700">
        <AlertIcon className="h-6 w-6" /> High risk ({rows.length})
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-slate-600">No one is flagged high risk.</p>
      ) : (
        <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <li key={r.beneficiary_id} className="rounded-xl border border-red-200 bg-red-50 p-3" data-testid="high-risk-row">
              <div className="flex items-baseline justify-between gap-2">
                <Link to={`/anm/register/${r.beneficiary_id}`} className="text-lg font-bold text-slate-900 underline-offset-2 hover:underline">
                  {r.name_latin} <span className="text-base font-normal text-slate-600">{r.name_native !== r.name_latin ? r.name_native : ''}</span>
                </Link>
                {r.last_bp && <span className="font-mono text-sm font-semibold text-red-700">BP {r.last_bp}</span>}
              </div>
              <p className="text-sm text-slate-700">{[r.relation, r.village].filter(Boolean).join(' · ')}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {r.risk_reasons.map((x) => (
                  <span key={x} className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">{en(`risk.${x}`)}</span>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Last visit {dateText(r.last_visit_date) || '—'}
                {r.next_due && <> · next due {dateText(r.next_due)}</>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
