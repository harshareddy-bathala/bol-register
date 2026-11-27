import { Link } from 'react-router'
import type { VisitedItem } from '../api/types'
import { useT } from '../i18n'
import { nameIn, relationText } from './format'
import { AlertIcon, CheckIcon, ClockIcon } from './icons'

// A visit saved today: red if high risk ("Tell the ANM"), amber if not confirmed.
export default function VisitedCard({ item }: { item: VisitedItem }) {
  const { t, lang } = useT()
  const [name, also] = nameIn(lang, item.name_native, item.name_latin)
  const tone = item.high_risk ? 'border-red-600 bg-red-50' : !item.confirmed ? 'border-amber-500 bg-amber-50' : 'border-emerald-300 bg-emerald-50'
  const iconTone = item.high_risk ? 'bg-red-600' : !item.confirmed ? 'bg-amber-500' : 'bg-emerald-600'
  return (
    <li>
      <Link
        to={`/person/${item.beneficiary_id}`}
        className={`flex items-start gap-3 rounded-2xl border-2 p-3 shadow-sm ${tone}`}
        data-testid="visited-card"
        data-high-risk={item.high_risk}
      >
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${iconTone}`}>
          {item.high_risk ? <AlertIcon className="h-7 w-7" /> : !item.confirmed ? <ClockIcon className="h-7 w-7" /> : <CheckIcon className="h-7 w-7" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold leading-tight text-slate-900">
            {name}
            {also && <span className="ml-2 text-sm font-normal text-slate-600">{also}</span>}
          </p>
          <p className="text-sm text-slate-700">
            {relationText(lang, item.relation_type, item.relation_name, item.relation_name_native)} · {item.village}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {item.high_risk ? (
              <>
                <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{t('tell_anm')}</span>
                {item.risk_reasons.map((r) => (
                  <span key={r} className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">{t(`risk.${r}`)}</span>
                ))}
              </>
            ) : (
              <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold text-slate-700">
                {item.confirmed ? t('visited_today') : t('draft')}
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  )
}
