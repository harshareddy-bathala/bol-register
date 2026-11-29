// One person as a tap card (People list, and the people an Ask answer is about):
// name in her script, relation · month or group, risk reasons and the next due date.
import type { PersonRow } from '../api/types'
import { useT } from '../i18n'
import { formatDate, nameIn, relationText } from './format'
import { AlertIcon, KindIcon } from './icons'
import PersonCard from './PersonCard'
import Tag from './Tag'

const KIND: Record<string, string> = { pregnant: 'anc', mother: 'pnc', child: 'newborn' }

export default function PersonRowCard({ p, testId = 'people-row' }: { p: PersonRow; testId?: string }) {
  const { t, lang } = useT()
  const [name, also] = nameIn(lang, p.name_native, p.name_latin, p.name_display)
  const relation = relationText(lang, p.relation_type, p.relation_name, p.relation_name_native, p.relation_display)
  const state = p.category === 'pregnant' && p.pregnancy_month ? t('months_n', { n: p.pregnancy_month }) : p.category !== 'other' ? t(`cat.${p.category}`) : ''
  return (
    <PersonCard
      to={`/app/person/${p.id}`}
      personId={p.id}
      tone={p.high_risk ? 'risk' : 'plain'}
      testId={testId}
      highRisk={p.high_risk}
      icon={p.high_risk ? <AlertIcon className="h-5 w-5" /> : <KindIcon kind={KIND[p.category] ?? 'general'} className="h-5 w-5" />}
      name={name}
      also={also}
      meta={[relation, state].filter(Boolean).join(' · ')}
      tags={
        <>
          {p.high_risk && p.risk_reasons.slice(0, 2).map((r) => <Tag key={r} tone="risk-soft">{t(`risk.${r}`)}</Tag>)}
          {p.next_due && <Tag>{t('next_due')}: {formatDate(p.next_due, lang)}</Tag>}
        </>
      }
    />
  )
}
