import { useT } from '../i18n'
import type { PendingItem } from '../voice/pending'
import { ClockIcon } from './icons'

// Something she said while the network was down: kept on the phone, shown amber
// as "waiting" until the server has it.
export default function PendingCard({ item, online, onOpen }: { item: PendingItem; online: boolean; onOpen: () => void }) {
  const { t } = useT()
  const time = new Date(item.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  return (
    <li className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-amber-500 bg-amber-50 p-3 shadow-sm" data-testid="pending-card" data-kind={item.kind}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
        <ClockIcon className="h-7 w-7" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold leading-tight text-slate-900">
          {item.name ?? `“${item.transcript.slice(0, 40)}${item.transcript.length > 40 ? '…' : ''}”`}
        </p>
        <p className="text-sm text-amber-900">
          {t(item.kind === 'save' ? 'pending_save' : 'pending_parse')} · {time} · {online ? t('pending_waiting') : t('offline')}
        </p>
        {item.kind === 'parse' && (
          <button type="button" onClick={onOpen} className="mt-2 min-h-12 rounded-xl bg-amber-600 px-4 font-semibold text-white">
            {t('pending_open')}
          </button>
        )}
      </div>
    </li>
  )
}
