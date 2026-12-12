import { Link } from 'react-router'
import type { HighRiskRow } from '../../api/types'
import { AlertIcon, ArrowIcon } from '../icons'
import Tag from '../Tag'
import ReferralBox from './ReferralBox'
import { dateText, en } from './labels'

// High-risk mothers at the top of the ANM dashboard, most recently flagged first.
export default function HighRiskList({ rows, onOpen, onAnswered }: { rows: HighRiskRow[]; onOpen: (id: number) => void; onAnswered: () => void }) {
  return (
    <section id="high-risk" aria-labelledby="hr-title" className="scroll-mt-24" data-testid="high-risk-list">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 id="hr-title" className="font-display flex items-center gap-2.5 text-[30px] leading-none text-ink">
          High risk <span className="nums text-risk">{rows.length}</span>
        </h2>
        {rows.some((r) => r.referral?.status === 'open') ? (
          <p className="text-[13.5px] font-semibold text-risk" data-testid="referrals-waiting">
            {rows.filter((r) => r.referral?.status === 'open').length} waiting for your reply
          </p>
        ) : (
          <p className="hidden text-[13.5px] text-mute sm:block">Most recently flagged first</p>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-[24px] border border-line bg-surface p-6 text-ink-2">No one is flagged high risk.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[...rows].sort((a, b) => Number(b.referral?.status === 'open') - Number(a.referral?.status === 'open')).map((r) => (
            <li key={r.beneficiary_id} className="flex min-w-0 flex-col rounded-[24px] border border-risk-line bg-risk-bg p-5" data-testid="high-risk-row">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-risk-fill text-on-risk">
                  <AlertIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[18px] font-semibold leading-tight text-ink">
                    {r.name_latin} {r.name_native !== r.name_latin && <span className="text-[15px] font-normal text-mute">{r.name_native}</span>}
                  </p>
                  <p className="mt-0.5 truncate text-[13.5px] text-ink-2">{[r.relation, r.village].filter(Boolean).join(' · ')}</p>
                </div>
                {r.last_bp && <span className="nums shrink-0 text-[15px] font-semibold text-risk">{r.last_bp}</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.risk_reasons.map((x) => <Tag key={x} tone="risk-soft">{en(`risk.${x}`)}</Tag>)}
              </div>
              {r.referral && <ReferralBox referral={r.referral} onAnswered={onAnswered} />}
              <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
                <p className="text-[12.5px] leading-relaxed text-ink-2">
                  Last visit {dateText(r.last_visit_date) || '—'}
                  {r.next_due && <><br />Next due {dateText(r.next_due)}</>}
                </p>
                <span className="flex shrink-0 gap-1.5">
                <button type="button" onClick={() => onOpen(r.beneficiary_id)} className="press inline-flex min-h-11 items-center rounded-full px-3 text-[13.5px] font-medium text-ink hover:bg-surface">
                  Quick look
                </button>
                <Link to={`/anm/register/${r.beneficiary_id}`} className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-risk-line bg-surface px-3.5 text-[13.5px] font-medium text-ink hover:border-risk">
                  Register <ArrowIcon className="h-4 w-4" />
                </Link>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
