import type { VisitedItem } from '../api/types'
import { useT } from '../i18n'
import { nameIn, relationText } from './format'
import { AlertIcon, CheckIcon, ClockIcon } from './icons'
import PersonCard from './PersonCard'
import Tag from './Tag'

// A visit saved today: red if high risk ("Tell the ANM"), amber if not confirmed.
export default function VisitedCard({ item }: { item: VisitedItem }) {
  const { t, lang } = useT()
  const [name, also] = nameIn(lang, item.name_native, item.name_latin, item.name_display)
  const tone = item.high_risk ? 'risk' : !item.confirmed ? 'wait' : 'done'
  const relation = relationText(lang, item.relation_type, item.relation_name, item.relation_name_native, item.relation_display)
  return (
    <PersonCard
      to={`/app/person/${item.beneficiary_id}`}
      personId={item.beneficiary_id}
      tone={tone}
      testId="visited-card"
      highRisk={item.high_risk}
      icon={item.high_risk ? <AlertIcon className="h-5 w-5" /> : !item.confirmed ? <ClockIcon className="h-5 w-5" /> : <CheckIcon className="h-5 w-5" />}
      name={name}
      also={also}
      meta={[relation, item.village].filter(Boolean).join(' · ')}
      tags={
        item.high_risk ? (
          <>
            <Tag tone="risk">{t('tell_anm')}</Tag>
            {item.risk_reasons.map((r) => <Tag key={r} tone="risk-soft">{t(`risk.${r}`)}</Tag>)}
          </>
        ) : (
          <Tag tone={item.confirmed ? 'plain' : 'wait'}>{item.confirmed ? t('visited_today') : t('draft')}</Tag>
        )
      }
    />
  )
}
