// Pregnancy month as nine segments (the latest month said at a visit).
import { tr } from '../../i18n'
import { PregnantIcon } from '../icons'

export default function PregnancyBar({ month, lang }: { month: number; lang: string }) {
  const m = Math.max(1, Math.min(9, month))
  return (
    <div className="mt-3 rounded-[20px] border border-line bg-surface p-4" data-testid="pregnancy-bar">
      <p className="flex items-center gap-2 text-small text-ink-2">
        <PregnantIcon className="h-4 w-4" /> {tr(lang, 'field.pregnancy_month')}
        <span className="ml-auto text-body font-semibold text-ink">{tr(lang, 'months_n', { n: month })}</span>
      </p>
      <div className="mt-3 grid grid-cols-9 gap-1" role="img" aria-label={`${m} / 9`}>
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={`h-2.5 rounded-full ${i < m ? 'bg-ink' : 'bg-line'}`} />
        ))}
      </div>
    </div>
  )
}
