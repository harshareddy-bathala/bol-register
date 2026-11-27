// The top of Today: a ring for houses done today, and the counts that matter
// (still to visit, high risk). Red only when there is high risk.
import { useT } from '../i18n'

interface Props {
  done: number
  total: number
  due: number
  risk: number
}

export default function TodaySummary({ done, total, due, risk }: Props) {
  const { t } = useT()
  const r = 26
  const c = 2 * Math.PI * r
  const part = total ? done / total : 0
  return (
    <div className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4" data-testid="today-summary">
      <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line)" strokeWidth="6" />
        <circle
          cx="32" cy="32" r={r} fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - part)} className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold text-ink">{t('houses_done', { done, total })}</p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-2">
          <span><b className="nums font-semibold text-ink">{due}</b> {t('count_due')}</span>
          <span className={risk ? 'text-risk' : ''}>
            <b className={`nums font-semibold ${risk ? 'text-risk' : 'text-ink'}`}>{risk}</b> {t('high_risk')}
          </span>
        </p>
      </div>
    </div>
  )
}
