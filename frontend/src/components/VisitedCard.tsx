import { useState } from 'react'
import { api } from '../api/client'
import type { VisitedItem } from '../api/types'
import { useT } from '../i18n'
import { cue } from '../voice/cues'
import { useSpeak } from '../voice/useSpeak'
import { nameIn, relationText } from './format'
import { AlertIcon, CheckIcon, ClockIcon, SpeakerIcon } from './icons'
import PersonCard from './PersonCard'
import Tag from './Tag'

// A visit saved today: red if high risk ("Tell the ANM"), amber if not confirmed.
// An amber one can be heard again and confirmed later ("Yes, save it").
export default function VisitedCard({ item, onChanged }: { item: VisitedItem; onChanged?: () => void }) {
  const { t, lang } = useT()
  const tts = useSpeak()
  const [busy, setBusy] = useState(false)
  const confirm = async () => {
    setBusy(true)
    tts.stop()
    try {
      await api.confirmVisit(item.visit_id)
      void cue('saved')
      onChanged?.()
    } catch {
      setBusy(false)
    }
  }
  const later = !item.confirmed && !!item.readback && (
    <>
      <button
        type="button"
        onClick={() => void tts.speak(item.readback!, lang)}
        className="press inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface px-3 text-[15px] font-semibold text-ink"
        data-testid="visited-hear"
      >
        <SpeakerIcon className="h-5 w-5" /> {t('hear_it')}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void confirm()}
        className="press inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-3 text-[15px] font-semibold text-paper disabled:opacity-50"
        data-testid="visited-confirm"
      >
        <CheckIcon className="h-5 w-5" /> {t('confirm_later')}
      </button>
    </>
  )
  const [name, also] = nameIn(lang, item.name_native, item.name_latin, item.name_display)
  const tone = item.high_risk ? 'risk' : !item.confirmed ? 'wait' : 'done'
  const relation = relationText(lang, item.relation_type, item.relation_name, item.relation_name_native, item.relation_display)
  return (
    <PersonCard
      to={`/app/person/${item.beneficiary_id}`}
      personId={item.beneficiary_id}
      tone={tone}
      testId="visited-card"
      actions={later || undefined}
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
