import { useT } from '../i18n'
import type { PendingItem } from '../voice/pending'
import { ClockIcon, WifiOffIcon } from './icons'
import PersonCard from './PersonCard'
import Tag from './Tag'

// Something she said while the network was down: kept on the phone, shown amber
// as "waiting" until the server has it.
export default function PendingCard({ item, online, onOpen }: { item: PendingItem; online: boolean; onOpen: () => void }) {
  const { t } = useT()
  const time = new Date(item.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  const name = item.name ?? `“${item.transcript.slice(0, 40)}${item.transcript.length > 40 ? '…' : ''}”`
  return (
    <PersonCard
        tone="wait"
        testId="pending-card"
        attrs={{ 'data-kind': item.kind }}
        icon={online ? <ClockIcon className="h-5 w-5" /> : <WifiOffIcon className="h-5 w-5" />}
        name={name}
        meta={`${t(item.kind === 'save' ? 'pending_save' : 'pending_parse')} · ${time}`}
        tags={<Tag tone="wait">{online ? t('pending_waiting') : t('offline')}</Tag>}
        extra={
          item.kind === 'parse' && (
            <button type="button" onClick={onOpen} className="press mt-3 min-h-11 rounded-full bg-ink px-4 text-[15px] font-medium text-paper">
              {t('pending_open')}
            </button>
          )
        }
      />
  )
}
