// Visits per day, last 14 days: one column per day, the high-risk part stacked
// on top in red (2 px surface gap between parts, 4 px rounded tops). Hover or
// focus a day for its numbers; the same numbers are in a screen-reader table.
import { useState } from 'react'
import type { AnmSummary } from '../../api/types'

const H = 150

export default function VisitsChart({ days }: { days: AnmSummary['per_day'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(2, ...days.map((d) => d.visits))
  const ticks = [0, Math.ceil(max / 2), max]
  const label = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  const total = days.reduce((n, d) => n + d.visits, 0)
  const h = hover != null ? days[hover] : null

  return (
    <figure className="rounded-[24px] border border-line bg-surface p-5" data-testid="visits-chart">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-body font-semibold text-ink">Visits, last 14 days</span>
        <span className="flex items-center gap-4 text-caption text-ink-2">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-ink-2" />All visits</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-risk" />High risk</span>
        </span>
      </figcaption>
      <p className="nums mt-1 text-caption text-mute">{h ? `${label(h.date)}: ${h.visits} visit${h.visits === 1 ? '' : 's'}, ${h.high_risk} high risk` : `${total} visits in two weeks`}</p>

      <div className="relative mt-4 flex gap-2" aria-hidden>
        {/* y ticks */}
        <div className="relative w-5 shrink-0 text-right text-[11px] text-mute" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="nums absolute right-0 -translate-y-1/2" style={{ top: H - (t / max) * H }}>{t}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 border-t border-line" style={{ top: H - (t / max) * H }} />
          ))}
          <div className="absolute inset-0 flex items-end justify-between gap-[2px]">
            {days.map((d, i) => {
              const all = (d.visits / max) * H
              const risk = (d.high_risk / max) * H
              const today = i === days.length - 1
              return (
                <button
                  key={d.date}
                  type="button"
                  tabIndex={-1}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  className="flex h-full flex-1 flex-col items-center justify-end"
                >
                  <span className={`flex w-full max-w-[24px] flex-col justify-end gap-[2px] transition-opacity ${hover != null && hover !== i ? 'opacity-50' : ''}`} style={{ height: Math.max(all, d.visits ? 3 : 0) }}>
                    {d.high_risk > 0 && <span className="w-full rounded-t-[4px] bg-risk" style={{ height: Math.max(risk - 2, 3) }} />}
                    {d.visits - d.high_risk > 0 && (
                      <span className={`w-full flex-1 ${d.high_risk ? '' : 'rounded-t-[4px]'} ${today ? 'bg-ink' : 'bg-ink-2'}`} />
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="ml-7 mt-2 flex justify-between text-[11px] text-mute" aria-hidden>
        <span>{label(days[0].date)}</span>
        <span>Today</span>
      </div>

      {/* The numbers without the picture, and keyboard access to every day */}
      <table className="sr-only">
        <caption>Visits per day, last 14 days</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Visits</th><th scope="col">High risk</th></tr></thead>
        <tbody>
          {days.map((d) => <tr key={d.date}><td>{label(d.date)}</td><td>{d.visits}</td><td>{d.high_risk}</td></tr>)}
        </tbody>
      </table>
    </figure>
  )
}
