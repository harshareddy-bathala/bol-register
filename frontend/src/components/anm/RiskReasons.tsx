// Why mothers are high risk right now: one bar per reason, value at the tip.
import type { AnmSummary } from '../../api/types'
import { en } from './labels'

export default function RiskReasons({ rows, people }: { rows: AnmSummary['risk_reasons']; people: number }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <div className="rounded-[24px] border border-line bg-surface p-5" data-testid="risk-reasons">
      <p className="text-body font-semibold text-ink">Why they are high risk</p>
      <p className="mt-1 text-caption text-mute">{people} {people === 1 ? 'mother' : 'mothers'} flagged now</p>
      {rows.length === 0 ? (
        <p className="mt-6 text-small text-ink-2">No one is flagged high risk.</p>
      ) : (
        <ul className="mt-5 flex flex-col gap-3.5">
          {rows.map((r) => (
            <li key={r.code}>
              <div className="flex items-baseline justify-between text-small">
                <span className="text-ink">{en(`risk.${r.code}`)}</span>
                <span className="nums font-semibold text-ink">{r.count}</span>
              </div>
              <div className="mt-1.5 h-2.5 rounded-full bg-sunk">
                <div className="h-full rounded-full bg-risk" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
