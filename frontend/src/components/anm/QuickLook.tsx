// A side drawer with one person's record: who she is, risk, BP trend and her
// visits, without leaving the dashboard. The printable register page is one tap away.
import { Rise } from 'cube-motion/react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { api } from '../../api/client'
import { useFetch } from '../../api/useFetch'
import { AlertIcon, ArrowIcon, CloseIcon } from '../icons'
import BpTrend from '../person/BpTrend'
import Tag from '../Tag'
import { buttonClass } from '../ui/Button'
import { dateText, en, medsText, signsText } from './labels'

export default function QuickLook({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, error } = useFetch(() => api.person(id))
  const b = data?.beneficiary

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={b ? b.name_latin : 'Person'} data-testid="quick-look">
      <div className="scrim" onClick={onClose} aria-hidden />
      <Rise className="relative flex h-full w-full max-w-[460px] flex-col overflow-y-auto border-l border-line bg-surface">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3">
          <p className="text-caption text-mute">Quick look</p>
          <button type="button" onClick={onClose} aria-label="Close" className="press grid h-11 w-11 place-items-center rounded-full hover:bg-sunk">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        {error && <p className="p-5 text-risk">Could not load this person.</p>}
        {b && data && (
          <div className="flex flex-col p-5">
            <h2 className="text-[28px] font-semibold leading-tight">
              {b.name_latin} {b.name_native !== b.name_latin && <span className="text-[20px] font-normal text-mute">{b.name_native}</span>}
            </h2>
            <p className="mt-1 text-small text-ink-2">
              {[b.relation_type && b.relation_name ? `${en(`relation.${b.relation_type}`).replace('{name}', b.relation_name)}` : '', b.village, b.age ? `${b.age} years` : ''].filter(Boolean).join(' · ')}
            </p>
            {b.high_risk && (
              <div className="mt-4 rounded-[20px] border border-risk-line bg-risk-bg p-4">
                <p className="flex items-center gap-2 text-small font-semibold text-risk"><AlertIcon className="h-4 w-4" /> High risk</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{b.risk_reasons.map((r) => <Tag key={r} tone="risk-soft">{en(`risk.${r}`)}</Tag>)}</div>
              </div>
            )}
            {data.due_items[0] && (
              <p className="mt-3 rounded-[20px] border border-line p-4 text-small">
                <span className="text-mute">Next due </span>
                <b className="font-semibold">{dateText(data.due_items[0].due_date)}</b> · {en(`kind.${data.due_items[0].kind}`)}
              </p>
            )}
            <BpTrend visits={data.visits} lang="en" />

            <h3 className="mt-6 text-small font-semibold text-ink-2">Visits ({data.visits.length})</h3>
            <ol className="mt-2 flex flex-col gap-2">
              {data.visits.map((v) => (
                <li key={v.id} className={`rounded-[16px] border p-3 text-small ${v.high_risk ? 'border-risk-line bg-risk-bg' : !v.confirmed ? 'border-wait-line bg-wait-bg' : 'border-line'}`}>
                  <p className="flex justify-between gap-2 font-semibold">
                    <span>{dateText(v.visit_date)}</span>
                    <span className="text-ink-2">{en(`kind.${v.visit_type}`)}</span>
                  </p>
                  <p className="nums mt-1 text-ink-2">
                    {[
                      v.bp_sys != null ? `BP ${v.bp_sys}/${v.bp_dia ?? '?'}` : '',
                      v.pregnancy_month ? `${v.pregnancy_month} months` : '',
                      medsText(v.medicines),
                    ].filter(Boolean).join(' · ')}
                  </p>
                  {v.danger_signs.length > 0 && <p className="mt-1 font-semibold text-risk">{signsText(v.danger_signs)}</p>}
                </li>
              ))}
            </ol>

            <Link to={`/anm/register/${b.id}`} className={buttonClass('primary', 'lg', 'mt-6')}>
              Printable register page <ArrowIcon className="h-5 w-5" />
            </Link>
          </div>
        )}
      </Rise>
    </div>
  )
}
