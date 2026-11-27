// ANM dashboard (CLAUDE.md 11, desktop and tablet, English): high-risk list on
// top, visits table with filters, CSV export, printable register pages and a
// demo reset in the footer.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { anmQuery, api } from '../api/client'
import type { AnmFilters, AnmVisit, HighRiskRow } from '../api/types'
import HighRiskList from '../components/anm/HighRiskList'
import VisitsTable from '../components/anm/VisitsTable'
import StatusChip from '../components/StatusChip'

export default function Anm() {
  const [filters, setFilters] = useState<AnmFilters>({})
  const [visits, setVisits] = useState<AnmVisit[] | null>(null)
  const [risky, setRisky] = useState<HighRiskRow[] | null>(null)
  const [error, setError] = useState(false)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      const [v, r] = await Promise.all([api.anmVisits(filters), api.highRisk()])
      setVisits(v)
      setRisky(r)
      setError(false)
    } catch {
      setError(true)
    }
  }, [filters])

  useEffect(() => {
    void load()
    // New visits come from the ASHAs' phones: refresh when the ANM comes back to this tab.
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [load])

  const reset = async () => {
    if (!window.confirm('Reset the demo? This deletes every visit and person added and restores the sample data.')) return
    try {
      await api.resetDemo()
      setNotice('Demo data reset.')
      await load()
    } catch {
      setError(true)
    }
  }

  const set = (patch: AnmFilters) => setFilters((f) => ({ ...f, ...patch }))
  const confirmedCount = visits?.filter((v) => v.confirmed).length ?? 0

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <h1 className="text-xl font-bold">Bol-Register · ANM dashboard</h1>
            <p className="text-sm text-slate-300">Visits recorded by voice by the ASHAs of this PHC</p>
          </div>
          <div className="flex items-center gap-3">
            <StatusChip />
            <Link to="/" className="rounded-lg px-3 py-2 text-sm text-slate-200 underline">ASHA app</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-6">
        {error && (
          <p className="rounded-xl border-2 border-amber-500 bg-amber-50 p-3 text-amber-900">
            The server is not reachable. <button type="button" className="underline" onClick={() => void load()}>Try again</button>
          </p>
        )}
        {notice && <p className="rounded-xl bg-emerald-50 p-3 text-emerald-800" role="status">{notice}</p>}

        {risky && <HighRiskList rows={risky} />}

        <section aria-labelledby="visits-title">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="visits-title" className="text-lg font-bold">Visits</h2>
              {visits && (
                <p className="text-sm text-slate-600">
                  {visits.length} visits · {confirmedCount} confirmed · {visits.length - confirmedCount} not confirmed
                </p>
              )}
            </div>
            <form className="flex flex-wrap items-end gap-3 text-sm" onSubmit={(e) => e.preventDefault()} aria-label="Filters">
              <label className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3">
                <input
                  type="checkbox"
                  checked={!!filters.high_risk}
                  onChange={(e) => set({ high_risk: e.target.checked || undefined })}
                  data-testid="filter-high-risk"
                  className="h-4 w-4 accent-red-600"
                />
                High risk only
              </label>
              <label className="flex flex-col">
                <span className="text-xs text-slate-600">From</span>
                <input type="date" value={filters.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })}
                  className="min-h-11 rounded-lg border border-slate-300 bg-white px-2" data-testid="filter-from" />
              </label>
              <label className="flex flex-col">
                <span className="text-xs text-slate-600">To</span>
                <input type="date" value={filters.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })}
                  className="min-h-11 rounded-lg border border-slate-300 bg-white px-2" data-testid="filter-to" />
              </label>
              {(filters.high_risk || filters.from || filters.to) && (
                <button type="button" onClick={() => setFilters({})} className="min-h-11 px-2 text-slate-600 underline">Clear</button>
              )}
              <a
                href={`/api/anm/export.csv${anmQuery(filters)}`}
                download
                data-testid="csv-export"
                className="inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-4 font-semibold text-white hover:bg-teal-800"
              >
                ⬇ Export CSV
              </a>
            </form>
          </div>
          {visits ? <VisitsTable rows={visits} /> : !error && <p className="text-slate-600">Loading…</p>}
          <p className="mt-2 text-xs text-slate-600">
            Click a name for the printable register page. High risk = BP ≥ 140 systolic or ≥ 90 diastolic, or any danger sign
            (prototype rule, to be reviewed by a clinician against MoHFW guidance).
          </p>
        </section>
      </main>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 text-xs text-slate-600">
        <span>Sample data — prototype. Fake people only; not an official register.</span>
        <button type="button" onClick={() => void reset()} data-testid="demo-reset"
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100">
          Reset demo data
        </button>
      </footer>
    </div>
  )
}
