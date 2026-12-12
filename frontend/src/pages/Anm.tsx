// ANM dashboard (CLAUDE.md 11, desktop and tablet first, English): overview
// (counts, 14-day visits chart, risk reasons), the high-risk list, the due
// board, the visits table (search, sort, filters, CSV), villages and ASHAs.
// A name anywhere opens a quick look; the register page prints.
import { useCallback, useEffect, useRef, useState } from 'react'
import { anmQuery, api, ApiError, HUMAN_REQUIRED } from '../api/client'
import type { AnmFilters, AnmSummary, AnmVisit, HighRiskRow, Profile } from '../api/types'
import AnmNav from '../components/anm/AnmNav'
import DueBoard from '../components/anm/DueBoard'
import HighRiskList from '../components/anm/HighRiskList'
import QuickLook from '../components/anm/QuickLook'
import RiskReasons from '../components/anm/RiskReasons'
import VillagesAshas from '../components/anm/VillagesAshas'
import VisitsChart from '../components/anm/VisitsChart'
import VisitsTable from '../components/anm/VisitsTable'
import { DownloadIcon } from '../components/icons'
import Chip from '../components/ui/Chip'
import { Skeleton, SkeletonCards } from '../components/ui/Skeleton'

function Stat({ n, label, sub, tone }: { n: number | string; label: string; sub?: string; tone?: 'risk' | 'wait' }) {
  const color = tone === 'risk' ? 'text-risk' : tone === 'wait' ? 'text-wait' : 'text-ink'
  return (
    <div className="min-w-0 rounded-[22px] border border-line bg-surface p-4">
      <p className="text-caption text-ink-2">{label}</p>
      <p className={`font-display nums mt-2 text-[44px] leading-none ${color}`}>{n}</p>
      {sub && <p className="mt-1.5 text-micro text-mute">{sub}</p>}
    </div>
  )
}

const iso = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
function rangeFor(days: number | null): Pick<AnmFilters, 'from' | 'to'> {
  if (days === null) return { from: undefined, to: undefined }
  const to = new Date()
  const from = new Date(Date.now() - (days - 1) * 86400000)
  return { from: iso(from), to: iso(to) }
}
const PRESETS: [string, number | null][] = [['All', null], ['Today', 1], ['7 days', 7], ['30 days', 30]]

// Registers the ASHA used to keep on paper, rebuilt from the same visits.
type RegisterKey = 'all' | 'anc' | 'medicines' | 'pnc' | 'immunisation'
const REGISTERS: [RegisterKey, string][] = [
  ['all', 'All visits'], ['anc', 'ANC register'], ['medicines', 'Medicines (IFA, calcium, Td)'],
  ['pnc', 'PNC & newborn'], ['immunisation', 'Immunisation'],
]
const REGISTER_TEST: Record<RegisterKey, (v: AnmVisit) => boolean> = {
  all: () => true,
  anc: (v) => v.visit_type === 'anc' || v.pregnancy_month != null,
  medicines: (v) => v.medicines.length > 0,
  pnc: (v) => v.visit_type === 'pnc' || v.visit_type === 'newborn',
  immunisation: (v) => v.visit_type === 'immunisation',
}

export default function Anm() {
  const [filters, setFilters] = useState<AnmFilters>({})
  const [query, setQuery] = useState('')
  const [reg, setReg] = useState<RegisterKey>('all')
  const [visits, setVisits] = useState<AnmVisit[] | null>(null)
  const [risky, setRisky] = useState<HighRiskRow[] | null>(null)
  const [sum, setSum] = useState<AnmSummary | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState(false)
  const [notice, setNotice] = useState('')
  const [look, setLook] = useState<number | null>(null)

  // Only the newest request may update the page (a slow older one could
  // otherwise overwrite a newer filter's rows).
  const latest = useRef(0)
  const seenRisk = useRef<Set<string> | null>(null)
  const load = useCallback(async () => {
    const mine = ++latest.current
    try {
      const [v, r, s, p] = await Promise.all([api.anmVisits(filters), api.highRisk(), api.anmSummary(), api.serverProfile()])
      if (mine !== latest.current) return
      // A new high-risk visit from an ASHA's phone: say so at the top.
      const key = (x: HighRiskRow) => `${x.beneficiary_id}:${x.last_visit_date}:${x.last_bp}`
      const ids = new Set(r.map(key))
      if (seenRisk.current) {
        const fresh = r.filter((x) => !seenRisk.current!.has(key(x)))
        if (fresh.length) setNotice(`New high-risk visit: ${fresh.map((x) => x.name_latin).join(', ')}`)
      }
      seenRisk.current = ids
      setVisits(v)
      setRisky(r)
      setSum(s)
      setProfile(p)
      setError(false)
    } catch {
      setError(true)
    }
  }, [filters])

  useEffect(() => {
    void load()
    // New visits come from the ASHAs' phones: refresh every 5 s while this tab
    // is on screen, and at once when the ANM comes back to it.
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, 5000)
    window.addEventListener('focus', load)
    return () => {
      window.clearInterval(tick)
      window.removeEventListener('focus', load)
    }
  }, [load])

  useEffect(() => {
    document.title = 'ANM dashboard — Bol-Register'
  }, [])

  const reset = async () => {
    if (!window.confirm('Reset the demo? This deletes every visit and person added and restores the sample data.')) return
    try {
      await api.resetDemo()
      setNotice('Demo data reset.')
      await load()
    } catch (err) {
      // A real deployment (no demo mode) refuses the reset: say so, it is not a failure.
      if (err instanceof ApiError && err.status === 403 && err.detail !== HUMAN_REQUIRED) setNotice('Reset is off: this register is not sample data.')
      else setError(true)
    }
  }

  const set = (patch: AnmFilters) => setFilters((f) => ({ ...f, ...patch }))
  const confirmedCount = visits?.filter((v) => v.confirmed).length ?? 0
  const filtered = !!(filters.high_risk || filters.from || filters.to || query)
  const preset = PRESETS.find(([, d]) => {
    const r = rangeFor(d)
    return r.from === filters.from && r.to === filters.to
  })?.[0]
  const dateLine = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
  const input = 'min-h-11 rounded-full border border-line-strong bg-surface px-4 text-[14px] text-ink outline-none focus:border-ink focus:shadow-[0_0_0_3px_var(--line)]'

  return (
    <div className="min-h-dvh bg-paper text-ink lg:grid lg:grid-cols-[248px_minmax(0,1fr)]" lang="en">
      <AnmNav onReset={() => void reset()} />

      <div className="min-w-0">
        <main className="mx-auto flex max-w-[1240px] flex-col gap-14 px-[max(4vw,16px)] py-8 lg:px-10 lg:py-10">
          {error && (
            <p className="rounded-[20px] border border-wait-line bg-wait-bg p-4 text-wait">
              The server is not reachable.{' '}
              <button type="button" className="underline underline-offset-4" onClick={() => void load()}>Try again</button>
            </p>
          )}
          {notice && <p className="rounded-[20px] border border-line bg-surface p-4 text-ink" role="status">{notice}</p>}

          {/* Overview */}
          <section id="overview" className="scroll-mt-24">
            <p className="text-small text-mute">{dateLine}</p>
            {/* Sizes are held while the data loads, so the tiles and charts never jump down:
                the heading keeps two lines on a phone (a PHC name often wraps), the sentence two. */}
            <h1 className="font-display mt-2 text-[clamp(38px,5vw,60px)] leading-[1.02] max-md:min-h-[2lh]">
              {profile?.phc ?? (error ? 'Primary Health Centre' : '\u00a0')}
            </h1>
            <p className="mt-3 min-h-[2lh] max-w-xl text-body text-ink-2">
              Visits recorded by voice by the ASHAs of this PHC{profile ? `, including ${profile.name} in ${profile.village}` : ''}.
            </p>
            <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat n={sum?.totals.visits ?? '–'} label="Visits recorded" sub={sum ? `${sum.totals.people} people on the register` : undefined} />
              <Stat n={risky?.length ?? '–'} label="High risk, open" tone={risky?.length ? 'risk' : undefined} sub="BP ≥ 140/90 or a danger sign" />
              <Stat n={sum?.totals.unconfirmed ?? '–'} label="Not confirmed" tone={sum?.totals.unconfirmed ? 'wait' : undefined} sub="Saved without a yes" />
              <Stat n={sum?.totals.due_today ?? '–'} label="Houses due today" sub={sum?.totals.overdue ? `${sum.totals.overdue} overdue` : 'None overdue'} />
            </div>
            {sum ? (
              <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <VisitsChart days={sum.per_day} />
                <RiskReasons rows={sum.risk_reasons} people={sum.totals.high_risk_people} />
              </div>
            ) : (
              !error && (
                <div role="status" aria-label="Loading" className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  {/* The real chart (281 px) and risk reasons (200 px; 281 beside the chart). */}
                  <Skeleton className="h-[281px] rounded-[24px]" />
                  <Skeleton className="h-[200px] rounded-[24px] lg:h-[281px]" />
                </div>
              )
            )}
          </section>

          {risky && <HighRiskList rows={risky} onOpen={setLook} onAnswered={() => void load()} />}
          {sum && <DueBoard due={sum.due} onOpen={setLook} />}

          <section id="visits" aria-labelledby="visits-title" className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="visits-title" className="font-display text-[30px] leading-none">Visits</h2>
                {visits && (
                  <p className="mt-2 text-caption text-mute">
                    {visits.length} visits · {confirmedCount} confirmed · {visits.length - confirmedCount} not confirmed
                  </p>
                )}
              </div>
              <a
                href={`/api/anm/export.csv${anmQuery(filters)}`}
                download
                data-testid="csv-export"
                className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-paper"
              >
                <DownloadIcon className="h-4 w-4" /> Export for Excel (CSV)
              </a>
            </div>

            {/* One spoken visit, many registers: each tab is the same visits, filtered */}
            <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Register" data-testid="register-tabs">
              {REGISTERS.map(([key, label]) => (
                <Chip key={key} on={reg === key} onClick={() => setReg(key)}>{label}</Chip>
              ))}
            </div>
            <p className="mt-2 text-caption text-mute">Every register is filled from the same spoken visits. Nothing is written twice.</p>

            {/* Filters: one row above the table they scope */}
            <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={(e) => e.preventDefault()} aria-label="Filters">
              <label className="min-w-[200px] flex-1">
                <span className="sr-only">Search by name or village</span>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or village…" className={`${input} w-full`} data-testid="visits-search" />
              </label>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Date range">
                {PRESETS.map(([label, days]) => (
                  <Chip key={label} on={preset === label} onClick={() => set(rangeFor(days))}>{label}</Chip>
                ))}
              </div>
              <label className="flex flex-col gap-1">
                <span className="pl-4 text-micro text-mute">From</span>
                <input type="date" value={filters.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} className={input} data-testid="filter-from" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="pl-4 text-micro text-mute">To</span>
                <input type="date" value={filters.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} className={input} data-testid="filter-to" />
              </label>
              <label className={`press flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[14px] ${filters.high_risk ? 'border-risk bg-risk-bg text-risk' : 'border-line-strong bg-surface text-ink'}`}>
                <input
                  type="checkbox"
                  checked={!!filters.high_risk}
                  onChange={(e) => set({ high_risk: e.target.checked || undefined })}
                  data-testid="filter-high-risk"
                  className="h-4 w-4 accent-[var(--risk)]"
                />
                High risk only
              </label>
              {filtered && (
                <button type="button" onClick={() => { setFilters({}); setQuery('') }} className="min-h-11 px-3 text-[14px] text-ink-2 underline underline-offset-4">
                  Clear
                </button>
              )}
            </form>

            <div className={`mt-4 transition-opacity ${visits && error ? 'opacity-60' : ''}`}>
              {visits ? <VisitsTable rows={visits.filter(REGISTER_TEST[reg])} query={query} onOpen={setLook} /> : !error && <SkeletonCards count={4} label="Loading" />}
            </div>
            <p className="mt-3 max-w-3xl text-micro leading-relaxed text-mute">
              Click a name for a quick look and the printable register page. High risk = BP ≥ 140 systolic or ≥ 90 diastolic, or any danger sign
              (prototype rule, to be reviewed by a clinician against MoHFW guidance).
            </p>
          </section>

          {sum && <VillagesAshas s={sum} />}

          <footer className="border-t border-line pt-6 text-micro text-mute lg:hidden">
            Sample data — prototype. Fake people only; not an official register.
          </footer>
        </main>
      </div>

      {look !== null && <QuickLook key={look} id={look} onClose={() => setLook(null)} />}
    </div>
  )
}
