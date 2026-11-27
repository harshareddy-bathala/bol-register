import type { DueItem } from '../api/types'
import { useT } from '../i18n'
import { nameIn, relationText } from './format'
import { AlertIcon, ClockIcon, KindIcon } from './icons'
import PersonCard from './PersonCard'
import Tag from './Tag'

// One house on the Today list. Red = high risk, amber = overdue.
export default function DueCard({ item }: { item: DueItem }) {
  const { t, lang } = useT()
  const [name, also] = nameIn(lang, item.name_native, item.name_latin, item.name_display)
  const tone = item.high_risk ? 'risk' : item.overdue ? 'wait' : 'plain'
  const relation = relationText(lang, item.relation_type, item.relation_name, item.relation_name_native, item.relation_display)
  return (
    <PersonCard
      to={`/app/person/${item.beneficiary_id}`}
      personId={item.beneficiary_id}
      tone={tone}
      testId="due-card"
      highRisk={item.high_risk}
      icon={item.high_risk ? <AlertIcon className="h-5 w-5" /> : item.overdue ? <ClockIcon className="h-5 w-5" /> : <KindIcon kind={item.kind} className="h-5 w-5" />}
      name={name}
      also={also}
      meta={[relation, item.village].filter(Boolean).join(' · ')}
      tags={
        <>
          {item.high_risk && <Tag tone="risk">{t('high_risk')}</Tag>}
          {item.high_risk && item.risk_reasons.map((r) => <Tag key={r} tone="risk-soft">{t(`risk.${r}`)}</Tag>)}
          {item.overdue && <Tag tone="wait">{t('overdue', { n: item.days_overdue })}</Tag>}
          <Tag>{t(`kind.${item.kind}`)}</Tag>
        </>
      }
    />
  )
}
