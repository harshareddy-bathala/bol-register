// ANM dashboard (CLAUDE.md 11, desktop and tablet first, English): overview with
// counts and an illustration, the high-risk list, the visits table with filters,
// CSV export, printable register pages and a demo reset.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { anmQuery, api } from '../api/client'
import type { AnmFilters, AnmVisit, HighRiskRow, Profile, TodayResponse } from '../api/types'
import HighRiskList from '../components/anm/HighRiskList'
import VisitsTable from '../components/anm/VisitsTable'
import { AlertIcon, ArrowIcon, DownloadIcon, GridIcon, ListIcon, ResetIcon } from '../components/icons'
import Figure from '../components/illustrations/Figure'
import StatusChip from '../components/StatusChip'
import ThemeToggle from '../components/ThemeToggle'
import MorphLink from '../lib/MorphLink'
import { useMedia } from '../lib/useMedia'

const NAV: [string, string, ReactNode][] = [
  ['#overview', 'Overview', <GridIcon key="o" className="h-[18px] w-[18px]" />],
  ['#high-risk', 'High risk', <AlertIcon key="h" className="h-[18px] w-[18px]" />],
  ['#visits', 'Visits', <ListIcon key="v" className="h-[18px] w-[18px]" />],
]

function Stat({ n, label, tone }: { n: number | string; label: string; tone?: 'risk' | 'wait' }) {
  const color = tone === 'risk' ? 'text-risk' : tone === 'wait' ? 'text-wait' : 'text-ink'
  return (
    <div className="min-w-0 rounded-[22px] border border-line bg-surface p-4">
      <p className={`font-display nums text-[44px] leading-none ${color}`}>{n}</p>
      <p className="mt-2 text-[13.5px] text-ink-2">{label}</p>
    </div>
  )
}

export default function Anm() {
  const [filters, setFilters] = useState<AnmFilters>({})
  const [visits, setVisits] = useState<AnmVisit[] | null>(null)
  const [risky, setRisky] = useState<HighRiskRow[] | null>(null)
  const [today, setToday] = useState<TodayResponse | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState(false)
  const [notice, setNotice] = useState('')
  const desktop = useMedia('(min-width: 1024px)')

  const load = useCallback(async () => {
    try {
      const [v, r, t, p] = await Promise.all([api.anmVisits(filters), api.highRisk(), api.today(), api.profile()])
      setVisits(v)
      setRisky(r)
      setToday(t)
      setProfile(p)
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

  useEffect(() => {
    document.title = 'ANM dashboard — Bol-Register'
  }, [])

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
  const filtered = !!(filters.high_risk || filters.from || filters.to)
  const dateLine = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
  const input = 'min-h-11 rounded-full border border-line-strong bg-surface px-4 text-[14px] text-ink outline-none focus:border-ink'

  const resetButton = (
    <button type="button" onClick={() => void reset()} data-testid="demo-reset" className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-[13.5px] text-ink-2 hover:border-ink hover:text-ink">
      <ResetIcon className="h-4 w-4" /> Reset demo data
    </button>
  )
  const footerTools = (
    <div className="flex items-center gap-2">
      {resetButton}
      <ThemeToggle />
    </div>
  )

  return (
    <div className="min-h-dvh bg-paper text-ink lg:grid lg:grid-cols-[248px_minmax(0,1fr)]" lang="en">
      {/* Sidebar (desktop) */}
      <aside className="hidden border-r border-line lg:block">
        <div className="sticky top-0 flex h-dvh flex-col px-5 py-6">
          <MorphLink to="/" className="font-display text-[26px] leading-none">Bol-Register</MorphLink>
          <p className="mt-1.5 text-[13px] text-mute">ANM dashboard</p>
          <nav className="mt-8 flex flex-col gap-1" aria-label="Dashboard">
            {NAV.map(([href, label, icon]) => (
              <a key={href} href={href} className="flex min-h-11 items-center gap-3 rounded-full px-3.5 text-[14.5px] text-ink-2 hover:bg-sunk hover:text-ink">
                {icon} {label}
              </a>
            ))}
            <MorphLink to="/app" className="flex min-h-11 items-center gap-3 rounded-full px-3.5 text-[14.5px] text-ink-2 hover:bg-sunk hover:text-ink">
              <ArrowIcon className="h-[18px] w-[18px]" /> ASHA app
            </MorphLink>
          </nav>
          <div className="mt-auto flex flex-col items-start gap-3">
            <StatusChip />
            {desktop && footerTools}
            <p className="text-[12px] leading-relaxed text-mute">Sample data — prototype. Fake people only; not an official register.</p>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Top bar (phone and tablet) */}
        <header className="sticky top-0 z-20 border-b border-line bg-paper lg:hidden">
          <div className="flex items-center justify-between gap-3 px-[max(4vw,16px)] py-3">
            <div>
              <MorphLink to="/" className="font-display block text-[22px] leading-none">Bol-Register</MorphLink>
              <p className="mt-1 text-[12.5px] text-mute">ANM dashboard</p>
            </div>
            <MorphLink to="/app" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong px-4 text-[13.5px] font-medium">
              ASHA app
            </MorphLink>
          </div>
          <nav className="flex gap-1.5 overflow-x-auto px-[max(4vw,16px)] pb-3" aria-label="Dashboard">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-2 text-[13.5px] text-ink-2">
                {label}
              </a>
            ))}
          </nav>
        </header>

        <main className="mx-auto flex max-w-[1240px] flex-col gap-12 px-[max(4vw,16px)] py-8 lg:px-10 lg:py-10">
          {error && (
            <p className="rounded-[20px] border border-wait-line bg-wait-bg p-4 text-wait">
              The server is not reachable.{' '}
              <button type="button" className="underline underline-offset-4" onClick={() => void load()}>Try again</button>
            </p>
          )}
          {notice && <p className="rounded-[20px] border border-line bg-surface p-4 text-ink" role="status">{notice}</p>}

          {/* Overview */}
          <section id="overview" className="grid scroll-mt-24 items-center gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0">
              <p className="text-[14px] text-mute">{dateLine}</p>
              <h1 className="font-display mt-2 text-[clamp(38px,5vw,60px)] leading-[1.02]">{profile?.phc ?? 'Primary Health Centre'}</h1>
              <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-ink-2">
                Visits recorded by voice by the ASHAs of this PHC{profile ? `, including ${profile.name} in ${profile.village}` : ''}.
              </p>
              <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat n={visits?.length ?? '–'} label={filtered ? 'Visits (filtered)' : 'Visits recorded'} />
                <Stat n={risky?.length ?? '–'} label="High risk, open" tone="risk" />
                <Stat n={visits ? visits.length - confirmedCount : '–'} label="Not confirmed" tone="wait" />
                <Stat n={today?.items.length ?? '–'} label="Houses due today" />
              </div>
            </div>
            <div className="hidden rounded-[28px] border border-line bg-surface p-3 md:block">
              <Figure name="hub" label="ASHAs linked to their ANM" intensity={0.7} />
            </div>
          </section>

          {risky && <HighRiskList rows={risky} />}

          <section id="visits" aria-labelledby="visits-title" className="scroll-mt-24">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="visits-title" className="font-display text-[30px] leading-none">Visits</h2>
                {visits && (
                  <p className="mt-2 text-[13.5px] text-mute">
                    {visits.length} visits · {confirmedCount} confirmed · {visits.length - confirmedCount} not confirmed
                  </p>
                )}
              </div>
              <form className="flex flex-wrap items-end gap-2.5" onSubmit={(e) => e.preventDefault()} aria-label="Filters">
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
                <label className="flex flex-col gap-1">
                  <span className="pl-4 text-[12px] text-mute">From</span>
                  <input type="date" value={filters.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} className={input} data-testid="filter-from" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="pl-4 text-[12px] text-mute">To</span>
                  <input type="date" value={filters.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} className={input} data-testid="filter-to" />
                </label>
                {filtered && (
                  <button type="button" onClick={() => setFilters({})} className="min-h-11 px-3 text-[14px] text-ink-2 underline underline-offset-4">Clear</button>
                )}
                <a
                  href={`/api/anm/export.csv${anmQuery(filters)}`}
                  download
                  data-testid="csv-export"
                  className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-paper"
                >
                  <DownloadIcon className="h-4 w-4" /> Export CSV
                </a>
              </form>
            </div>
            {visits ? <VisitsTable rows={visits} /> : !error && <p className="text-mute">Loading…</p>}
            <p className="mt-3 max-w-3xl text-[12.5px] leading-relaxed text-mute">
              Click a name for the printable register page. High risk = BP ≥ 140 systolic or ≥ 90 diastolic, or any danger sign
              (prototype rule, to be reviewed by a clinician against MoHFW guidance).
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[12.5px] text-mute lg:hidden">
            <span>Sample data — prototype. Fake people only; not an official register.</span>
            {!desktop && footerTools}
          </footer>
        </main>
      </div>
    </div>
  )
}
