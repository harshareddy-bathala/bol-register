import { useState } from 'react'
import { api } from '../../api/client'
import type { ReferralOutcome, ReferralRow } from '../../api/types'
import { ChatIcon, CheckIcon, ClockIcon } from '../icons'

// The ANM's side of the referral loop, inside a high-risk card: what the ASHA
// sent, how long it has waited, and four fixed replies (+ a short note). The
// reply is read aloud on the ASHA's phone in her language. No advice is generated.
export const OUTCOMES: { code: ReferralOutcome; label: string }[] = [
  { code: 'come_to_phc', label: 'Bring her to PHC' },
  { code: 'will_visit', label: 'I will visit' },
  { code: 'seen_at_phc', label: 'Seen at PHC' },
  { code: 'follow_up_done', label: 'Follow-up done' },
]

export function waited(fromIso: string, toIso?: string | null): string {
  const utc = (s: string) => new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`).getTime() // stored in UTC
  const mins = Math.max(0, Math.round(((toIso ? utc(toIso) : Date.now()) - utc(fromIso)) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min`
  if (mins < 48 * 60) return `${Math.round(mins / 60)} h`
  return `${Math.round(mins / 1440)} days`
}

export default function ReferralBox({ referral, onAnswered }: { referral: ReferralRow; onAnswered: () => void }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (referral.status === 'answered') {
    const label = OUTCOMES.find((o) => o.code === referral.outcome)?.label ?? referral.outcome
    return (
      <div className="mt-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-[13px] text-ink-2" data-testid="referral-answered">
        <p className="flex items-center gap-1.5 font-semibold text-ink"><CheckIcon className="h-4 w-4" /> Replied: {label}</p>
        <p className="mt-0.5">
          in {waited(referral.created_at, referral.answered_at)}
          {' · '}{referral.heard_at ? 'ASHA heard it' : 'not heard yet on her phone'}
          {referral.note && <> · “{referral.note}”</>}
        </p>
      </div>
    )
  }

  const send = async (outcome: ReferralOutcome) => {
    setBusy(true)
    setError('')
    try {
      await api.answerReferral(referral.id, outcome, note)
      onAnswered()
    } catch {
      setError('Not sent. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-3 rounded-2xl border border-risk-line bg-surface p-3.5" data-testid="referral-open">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-risk">
        <ClockIcon className="h-4 w-4" /> Waiting for your reply · {waited(referral.created_at)}
      </p>
      {referral.visit?.transcript && referral.visit.transcript !== '(sample data)' && (
        <p className="mt-1.5 flex gap-1.5 text-[13px] leading-snug text-ink-2">
          <ChatIcon className="mt-0.5 h-4 w-4 shrink-0" /> <span className="line-clamp-2">“{referral.visit.transcript}”</span>
        </p>
      )}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {OUTCOMES.map((o) => (
          <button
            key={o.code}
            type="button"
            disabled={busy}
            onClick={() => void send(o.code)}
            className="press min-h-11 rounded-full border border-line-strong px-2 text-[13px] font-medium text-ink hover:border-ink disabled:opacity-50"
            data-testid={`referral-${o.code}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value.slice(0, 200))}
        placeholder="Short note (optional), e.g. Thursday 10 am"
        aria-label="Short note for the ASHA"
        className="mt-2 min-h-11 w-full rounded-full border border-line bg-paper px-3.5 text-[13px] text-ink placeholder:text-mute"
        data-testid="referral-note"
      />
      {error && <p className="mt-1.5 text-[12.5px] text-risk" role="alert">{error}</p>}
    </div>
  )
}
