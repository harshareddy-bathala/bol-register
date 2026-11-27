import { Link } from 'react-router'
import type { DueItem } from '../api/types'
import { useT } from '../i18n'
import { relationText } from './format'
import { AlertIcon, ClockIcon, KindIcon } from './icons'

// One house on the Today list. Red = high risk, amber = overdue.
export default function DueCard({ item }: { item: DueItem }) {
  const { t, lang } = useT()
  const tone = item.high_risk
    ? 'border-red-600 bg-red-50'
    : item.overdue
      ? 'border-amber-500 bg-amber-50'
      : 'border-slate-200 bg-white'
  const iconTone = item.high_risk ? 'bg-red-600' : item.overdue ? 'bg-amber-500' : 'bg-teal-600'
  const showLatin = item.name_native !== item.name_latin

  return (
    <li>
      <Link
        to={`/person/${item.beneficiary_id}`}
        className={`flex items-start gap-3 rounded-2xl border-2 p-3 shadow-sm ${tone}`}
        data-testid="due-card"
        data-high-risk={item.high_risk}
      >
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${iconTone}`}>
        {item.high_risk ? <AlertIcon className="h-7 w-7" /> : <KindIcon kind={item.kind} className="h-7 w-7" />}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold leading-tight text-slate-900">
          {item.name_native}
          {showLatin && <span className="ml-2 text-sm font-normal text-slate-500">{item.name_latin}</span>}
        </p>
        <p className="text-sm text-slate-700">
          {relationText(lang, item.relation_type, item.relation_name, item.relation_name_native)} · {item.village}
        </p>
        <p className="mt-1 text-sm text-slate-600">{t(`kind.${item.kind}`)}</p>

        {item.high_risk && (
          <div className="mt-2 flex flex-wrap gap-1">
            <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{t('high_risk')}</span>
            {item.risk_reasons.map((r) => (
              <span key={r} className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                {t(`risk.${r}`)}
              </span>
            ))}
          </div>
        )}
        {item.overdue && (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">
            <ClockIcon className="h-3.5 w-3.5" />
            {t('overdue', { n: item.days_overdue })}
          </p>
        )}
      </div>
      </Link>
    </li>
  )
}
