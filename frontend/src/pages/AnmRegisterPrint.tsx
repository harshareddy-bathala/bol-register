// A clean, printable register-style page for one beneficiary (CLAUDE.md 11).
// Clearly marked as sample data: this is a prototype, not an official form.
import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { api } from '../api/client'
import { useFetch } from '../api/useFetch'
import { dateText, en, medsText, signsText } from '../components/anm/labels'
import { BackIcon, PrinterIcon } from '../components/icons'
import MorphLink from '../lib/MorphLink'

const RELATION: Record<string, string> = { wife_of: 'Wife of', daughter_of: 'Daughter of', mother_of: 'Mother of' }
const CATEGORY: Record<string, string> = { pregnant: 'Pregnant woman', mother: 'Mother (postnatal)', child: 'Child', other: 'Other' }

function Cell({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 border border-line-strong px-2.5 py-1.5 [overflow-wrap:anywhere]">
      <div className="text-[11px] text-mute">{label}</div>
      <div className="min-h-5 font-semibold">{value || '—'}</div>
    </div>
  )
}

export default function AnmRegisterPrint() {
  const { id } = useParams()
  const person = useFetch(() => api.person(Number(id)))
  const profile = useFetch(api.serverProfile)
  const d = person.data
  const b = d?.beneficiary
  const visits = d ? [...d.visits].reverse() : [] // registers run oldest first

  return (
    <div className="min-h-dvh bg-paper py-6 print:bg-white print:py-0" lang="en">
      <div className="mx-auto mb-4 flex max-w-5xl justify-between px-4 print:hidden">
        <MorphLink to="/anm" className="press inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[14.5px] text-ink hover:bg-sunk">
          <BackIcon className="h-5 w-5" /> ANM dashboard
        </MorphLink>
        <button type="button" onClick={() => window.print()} className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-semibold text-paper" data-testid="print">
          <PrinterIcon className="h-5 w-5" /> Print
        </button>
      </div>

      {person.error && <p className="mx-auto max-w-5xl px-4 text-risk">This person could not be loaded.</p>}
      {b && (
        <article className="mx-auto max-w-5xl rounded-[24px] border border-line bg-surface p-8 text-sm text-ink print:max-w-none print:rounded-none print:border-0 print:p-0" data-testid="register-page">
          <p className="mb-4 rounded-xl border border-dashed border-wait-line bg-wait-bg p-2 text-center text-xs font-semibold text-wait print:rounded-none print:border-black print:bg-white print:text-black">
            Sample data — prototype, not an official form
          </p>
          <header className="mb-4 flex items-end justify-between border-b-2 border-ink pb-3">
            <div>
              <h1 className="font-display text-[28px] leading-none">Beneficiary register — home visits</h1>
              <p className="mt-1 text-xs text-mute">Recorded by voice with Bol-Register</p>
            </div>
            <div className="text-right text-xs">
              <div>PHC: <b>{profile.data?.phc ?? ''}</b></div>
              <div>ASHA: <b>{profile.data?.name ?? ''}</b> · {profile.data?.village ?? ''}</div>
              <div>Printed {dateText(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }))}</div>
            </div>
          </header>

          <section className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-0">
            <Cell label="Reg. no." value={`BR-${String(b.id).padStart(4, '0')}`} />
            <Cell label="Name" value={<>{b.name_latin} {b.name_native !== b.name_latin && <span className="font-normal">({b.name_native})</span>}</>} />
            <Cell label="Relation" value={b.relation_type ? `${RELATION[b.relation_type]} ${b.relation_name}` : ''} />
            <Cell label="Village" value={b.village} />
            <Cell label="Age" value={b.age ?? ''} />
            <Cell label="Category" value={CATEGORY[b.category] ?? b.category} />
            <Cell label="Registered on" value={dateText(b.registered_on)} />
            <Cell label="Month at registration" value={b.pregnancy_month_at_registration ?? ''} />
            <div className="col-span-2 border border-line-strong px-2.5 py-1.5">
              <div className="text-[11px] text-mute">High risk</div>
              <div className={`font-semibold ${b.high_risk ? 'text-risk' : ''}`}>
                {b.high_risk ? `YES — ${b.risk_reasons.map((r) => en(`risk.${r}`)).join(', ')}` : 'No'}
              </div>
            </div>
            <div className="col-span-2 border border-line-strong px-2.5 py-1.5">
              <div className="text-[11px] text-mute">Next due</div>
              <div className="font-semibold">{d.due_items[0] ? `${dateText(d.due_items[0].due_date)} · ${en(`kind.${d.due_items[0].kind}`)}` : '—'}</div>
            </div>
          </section>

          <h2 className="mb-2 mt-6 text-base font-semibold">Visits</h2>
          {/* On a phone the A4 table scrolls sideways on its own; on paper it is full width. */}
          <div className="-mx-1 overflow-x-auto px-1 print:mx-0 print:overflow-visible print:px-0" tabIndex={0} role="region" aria-label="Visits table">
          <table className="w-full min-w-[680px] border-collapse text-xs [overflow-wrap:anywhere] print:min-w-0" data-testid="register-visits">
            <thead>
              <tr className="bg-sunk print:bg-white">
                {['#', 'Date', 'Type', 'Month', 'BP', 'Weight (kg)', 'Medicines', 'Danger signs', 'Next date', 'High risk', 'Confirmed', 'ANM sign'].map((h) => (
                  <th key={h} className="border border-line-strong px-1.5 py-1 text-left font-semibold [overflow-wrap:normal]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visits.map((v, i) => (
                <tr key={v.id} className={v.high_risk ? 'font-semibold' : ''}>
                  <td className="border border-line-strong px-1.5 py-1">{i + 1}</td>
                  <td className="whitespace-nowrap border border-line-strong px-1.5 py-1">{dateText(v.visit_date)}</td>
                  <td className="border border-line-strong px-1.5 py-1">{en(`kind.${v.visit_type}`)}</td>
                  <td className="border border-line-strong px-1.5 py-1">{v.pregnancy_month ?? ''}</td>
                  <td className="whitespace-nowrap border border-line-strong px-1.5 py-1">{v.bp_sys != null ? `${v.bp_sys}/${v.bp_dia ?? '?'}` : ''}</td>
                  <td className="border border-line-strong px-1.5 py-1">{v.weight_kg ?? ''}</td>
                  <td className="border border-line-strong px-1.5 py-1">{medsText(v.medicines)}</td>
                  <td className="border border-line-strong px-1.5 py-1">{signsText(v.danger_signs)}</td>
                  <td className="whitespace-nowrap border border-line-strong px-1.5 py-1">{dateText(v.next_visit_date)}</td>
                  <td className={`border border-line-strong px-1.5 py-1 ${v.high_risk ? 'text-risk' : ''}`}>{v.high_risk ? 'YES' : ''}</td>
                  <td className="border border-line-strong px-1.5 py-1">{v.confirmed ? '✓' : 'No'}</td>
                  <td className="w-20 border border-line-strong px-1.5 py-1" />
                </tr>
              ))}
              {visits.length === 0 && (
                <tr><td colSpan={12} className="border border-line-strong px-1.5 py-3 text-center text-mute">No visits yet</td></tr>
              )}
            </tbody>
          </table>
          </div>
          <p className="mt-4 text-[10px] text-mute">
            Fake sample data generated for a hackathon prototype. Risk flags use prototype thresholds (BP ≥ 140/90 or any danger sign)
            and must be reviewed by a clinician against MoHFW guidance before any real use.
          </p>
        </article>
      )}
    </div>
  )
}
