// Her monthly incentive claim, filled from the visits she confirmed by voice.
// Unconfirmed visits are shown in amber: they are not claimed until she says yes.
// Rates are sample rates (backend/app/templates/incentive.json), and the card says so.
import { useState } from 'react'
import type { Claim } from '../api/types'
import { useT } from '../i18n'
import { localProfile } from '../lib/profile'
import { useProviders } from '../voice/providers'
import { RupeeIcon } from './icons'

export default function ClaimCard({ claim, compact = false, foldable = false }: { claim: Claim; compact?: boolean; foldable?: boolean }) {
  const { t } = useT()
  // With her own profile in this browser, the visits still come from a demo register:
  // her own copy of it on the live demo (DEMO_SANDBOX), else the shared one. Say which.
  const own = useProviders()?.sandbox === true
  const shared = !!localProfile()
  const [open, setOpen] = useState(!foldable)
  const lines = !compact && open
  return (
    <div className="rounded-[22px] border border-line bg-surface p-4" data-testid="claim-card">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-paper">
          <RupeeIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-small text-mute">{t('claim_title')}</p>
          {shared && <p className="text-micro text-mute" data-testid="claim-shared">{t(own ? 'claim_own' : 'claim_shared')}</p>}
          <p className="nums text-[26px] font-semibold leading-tight text-ink" data-testid="claim-total">
            {t('claim_rupees', { n: claim.total.toLocaleString('en-IN') })}
          </p>
        </div>
      </div>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="text-small text-ink-2">{t('claim_visits', { n: claim.visits_counted })}</p>
        {foldable && claim.lines.length > 0 && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="claim-details"
            className="press -mr-2 min-h-11 shrink-0 rounded-full px-3 text-small font-medium text-ink underline-offset-4 hover:underline">
            {t('claim_details')} {open ? '▴' : '▾'}
          </button>
        )}
      </div>
      {lines && claim.lines.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {claim.lines.map((ln) => (
            <li key={ln.code} className="flex items-center justify-between gap-3 py-2 text-small">
              <span className="text-ink">{t(`act.${ln.code}`)} <span className="nums text-mute">× {ln.count}</span></span>
              <span className="nums font-medium text-ink">₹{ln.amount.toLocaleString('en-IN')}</span>
            </li>
          ))}
        </ul>
      )}
      {claim.unconfirmed > 0 && (
        <p className="mt-3 rounded-xl border border-wait-line bg-wait-bg px-3 py-2 text-small font-medium text-wait">
          {t('claim_pending', { n: claim.unconfirmed })}
        </p>
      )}
      {(!foldable || open) && <p className="mt-2 text-micro text-mute">{t('claim_note')}</p>}
    </div>
  )
}
