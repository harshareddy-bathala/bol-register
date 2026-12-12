// BP over her visits, oldest to newest: systolic and diastolic lines, with the
// prototype's high-risk thresholds (140 / 90) dashed in red. Points at or over
// a threshold are red. Shown only with two or more BP readings.
import type { VisitRecord } from '../../api/types'
import { tr } from '../../i18n'
import { formatDate } from '../format'
import { HeartIcon } from '../icons'

const W = 320
const H = 120
const PAD = { l: 8, r: 8, t: 12, b: 22 } // room for 13-unit labels (~12 px on a phone)

export default function BpTrend({ visits, lang }: { visits: VisitRecord[]; lang: string }) {
  const pts = visits
    .filter((v) => v.bp_sys != null)
    .slice(0, 8)
    .reverse()
  if (pts.length < 2) return null
  const values = pts.flatMap((v) => [v.bp_sys!, v.bp_dia ?? v.bp_sys!]).concat([140, 90])
  const lo = Math.min(...values) - 8
  const hi = Math.max(...values) + 8
  const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / (pts.length - 1)
  const y = (v: number) => PAD.t + ((hi - v) * (H - PAD.t - PAD.b)) / (hi - lo)
  const line = (get: (v: VisitRecord) => number | null) =>
    pts.map((v, i) => (get(v) == null ? '' : `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(get(v)!).toFixed(1)}`)).join(' ')
  const last = pts[pts.length - 1]

  return (
    <div className="mt-3 rounded-[20px] border border-line bg-surface p-4" data-testid="bp-trend">
      <p className="flex items-center gap-2 text-small text-ink-2">
        <HeartIcon className="h-4 w-4" /> BP
        <span className={`nums ml-auto text-body font-semibold ${last.bp_sys! >= 140 || (last.bp_dia ?? 0) >= 90 ? 'text-risk' : 'text-ink'}`}>
          {last.bp_sys}/{last.bp_dia ?? '?'}
        </span>
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={pts.map((v) => `${formatDate(v.visit_date, lang)}: ${v.bp_sys}/${v.bp_dia ?? '?'}`).join(', ')}>
        {[140, 90].map((th) => (
          <g key={th}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(th)} y2={y(th)} stroke="var(--risk)" strokeWidth="1" strokeDasharray="4 4" opacity="0.6" />
            <text x={PAD.l} y={y(th) - 3} fontSize="13" fill="var(--risk)">{th}</text>
          </g>
        ))}
        <path d={line((v) => v.bp_sys)} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
        <path d={line((v) => v.bp_dia)} fill="none" stroke="var(--ink-2)" strokeWidth="1.5" strokeDasharray="1 0" strokeLinejoin="round" opacity="0.7" />
        {pts.map((v, i) => (
          <g key={v.id}>
            <circle cx={x(i)} cy={y(v.bp_sys!)} r="3.5" fill={v.bp_sys! >= 140 ? 'var(--risk)' : 'var(--ink)'} />
            {v.bp_dia != null && <circle cx={x(i)} cy={y(v.bp_dia)} r="3" fill={v.bp_dia >= 90 ? 'var(--risk)' : 'var(--ink-2)'} />}
          </g>
        ))}
        <text x={PAD.l} y={H - 4} fontSize="13" fill="var(--mute)">{formatDate(pts[0].visit_date, lang)}</text>
        <text x={W - PAD.r} y={H - 4} fontSize="13" textAnchor="end" fill="var(--mute)">{formatDate(last.visit_date, lang)}</text>
      </svg>
      <p className="mt-1 text-micro text-mute">{tr(lang, 'visits')}: {pts.length}</p>
    </div>
  )
}
