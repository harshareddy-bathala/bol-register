// A clean, printable register-style page for one beneficiary (CLAUDE.md 11).
// Clearly marked as sample data: this is a prototype, not an official form.
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import { useFetch } from '../api/useFetch'
import { dateText, en, medsText, signsText } from '../components/anm/labels'

const RELATION: Record<string, string> = { wife_of: 'Wife of', daughter_of: 'Daughter of', mother_of: 'Mother of' }
const CATEGORY: Record<string, string> = { pregnant: 'Pregnant woman', mother: 'Mother (postnatal)', child: 'Child', other: 'Other' }

function Cell({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="border border-slate-400 px-2 py-1">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="min-h-5 font-semibold">{value || '—'}</div>
    </div>
  )
}

export default function AnmRegisterPrint() {
  const { id } = useParams()
  const person = useFetch(() => api.person(Number(id)))
  const profile = useFetch(api.profile)
  const d = person.data
  const b = d?.beneficiary
  const visits = d ? [...d.visits].reverse() : [] // registers run oldest first

  return (
    <div className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-5xl justify-between px-4 print:hidden">
        <Link to="/anm" className="inline-flex min-h-11 items-center text-teal-800 underline">← ANM dashboard</Link>
        <button type="button" onClick={() => window.print()} className="min-h-11 rounded-lg bg-slate-800 px-4 font-semibold text-white" data-testid="print">
          🖨 Print
        </button>
      </div>

      {person.error && <p className="mx-auto max-w-5xl px-4 text-red-700">This person could not be loaded.</p>}
      {b && (
        <article className="mx-auto max-w-5xl bg-white p-6 text-sm text-slate-900 shadow print:max-w-none print:p-0 print:shadow-none" data-testid="register-page">
          <p className="mb-3 border-2 border-dashed border-amber-500 bg-amber-50 p-2 text-center text-xs font-bold uppercase tracking-wide text-amber-900 print:bg-white">
            Sample data — prototype, not an official form
          </p>
          <header className="mb-3 flex items-end justify-between border-b-2 border-slate-800 pb-2">
            <div>
              <h1 className="text-xl font-bold">Beneficiary register — home visits</h1>
              <p className="text-xs text-slate-600">Recorded by voice with Bol-Register</p>
            </div>
            <div className="text-right text-xs">
              <div>PHC: <b>{profile.data?.phc ?? ''}</b></div>
              <div>ASHA: <b>{profile.data?.name ?? ''}</b> · {profile.data?.village ?? ''}</div>
              <div>Printed {dateText(new Date().toISOString().slice(0, 10))}</div>
            </div>
          </header>

          <section className="grid grid-cols-4 gap-0">
            <Cell label="Reg. no." value={`BR-${String(b.id).padStart(4, '0')}`} />
            <Cell label="Name" value={<>{b.name_latin} {b.name_native !== b.name_latin && <span className="font-normal">({b.name_native})</span>}</>} />
            <Cell label="Relation" value={b.relation_type ? `${RELATION[b.relation_type]} ${b.relation_name}` : ''} />
            <Cell label="Village" value={b.village} />
            <Cell label="Age" value={b.age ?? ''} />
            <Cell label="Category" value={CATEGORY[b.category] ?? b.category} />
            <Cell label="Registered on" value={dateText(b.registered_on)} />
            <Cell label="Month at registration" value={b.pregnancy_month_at_registration ?? ''} />
            <div className="col-span-2 border border-slate-400 px-2 py-1">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">High risk</div>
              <div className={`font-semibold ${b.high_risk ? 'text-red-700' : ''}`}>
                {b.high_risk ? `YES — ${b.risk_reasons.map((r) => en(`risk.${r}`)).join(', ')}` : 'No'}
              </div>
            </div>
            <div className="col-span-2 border border-slate-400 px-2 py-1">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">Next due</div>
              <div className="font-semibold">{d.due_items[0] ? `${dateText(d.due_items[0].due_date)} · ${en(`kind.${d.due_items[0].kind}`)}` : '—'}</div>
            </div>
          </section>

          <h2 className="mb-1 mt-4 font-bold">Visits</h2>
          <table className="w-full border-collapse text-xs" data-testid="register-visits">
            <thead>
              <tr className="bg-slate-100 print:bg-white">
                {['#', 'Date', 'Type', 'Month', 'BP', 'Weight (kg)', 'Medicines', 'Danger signs', 'Next date', 'High risk', 'Confirmed', 'ANM sign'].map((h) => (
                  <th key={h} className="border border-slate-400 px-1.5 py-1 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visits.map((v, i) => (
                <tr key={v.id} className={v.high_risk ? 'font-semibold' : ''}>
                  <td className="border border-slate-400 px-1.5 py-1">{i + 1}</td>
                  <td className="whitespace-nowrap border border-slate-400 px-1.5 py-1">{dateText(v.visit_date)}</td>
                  <td className="border border-slate-400 px-1.5 py-1">{en(`kind.${v.visit_type}`)}</td>
                  <td className="border border-slate-400 px-1.5 py-1">{v.pregnancy_month ?? ''}</td>
                  <td className="whitespace-nowrap border border-slate-400 px-1.5 py-1">{v.bp_sys != null ? `${v.bp_sys}/${v.bp_dia ?? '?'}` : ''}</td>
                  <td className="border border-slate-400 px-1.5 py-1">{v.weight_kg ?? ''}</td>
                  <td className="border border-slate-400 px-1.5 py-1">{medsText(v.medicines)}</td>
                  <td className="border border-slate-400 px-1.5 py-1">{signsText(v.danger_signs)}</td>
                  <td className="whitespace-nowrap border border-slate-400 px-1.5 py-1">{dateText(v.next_visit_date)}</td>
                  <td className={`border border-slate-400 px-1.5 py-1 ${v.high_risk ? 'text-red-700' : ''}`}>{v.high_risk ? 'YES' : ''}</td>
                  <td className="border border-slate-400 px-1.5 py-1">{v.confirmed ? '✓' : 'No'}</td>
                  <td className="w-20 border border-slate-400 px-1.5 py-1" />
                </tr>
              ))}
              {visits.length === 0 && (
                <tr><td colSpan={12} className="border border-slate-400 px-1.5 py-3 text-center text-slate-500">No visits yet</td></tr>
              )}
            </tbody>
          </table>
          <p className="mt-4 text-[10px] text-slate-500">
            Fake sample data generated for a hackathon prototype. Risk flags use prototype thresholds (BP ≥ 140/90 or any danger sign)
            and must be reviewed by a clinician against MoHFW guidance before any real use.
          </p>
        </article>
      )}
    </div>
  )
}
