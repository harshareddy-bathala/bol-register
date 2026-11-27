// A miniature of the ANM dashboard for the landing page, drawn from static
// demo numbers (not live data): counts, a 14-day visits chart with the
// high-risk share in red, and the high-risk list.
const DAYS = [2, 1, 3, 0, 2, 4, 1, 2, 3, 1, 0, 2, 3, 2]
const RISKY = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1]

export default function AnmPreview() {
  const max = Math.max(...DAYS)
  return (
    <div className="overflow-hidden rounded-[22px] border border-line bg-paper text-ink shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)]" role="img" aria-label="The ANM dashboard: visit counts, a two-week visits chart and the high-risk list">
      <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5">
        {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-line-strong" />)}
        <span className="ml-3 truncate rounded-full bg-sunk px-3 py-0.5 text-[10.5px] text-mute">bol-register / anm</span>
      </div>
      <div className="grid sm:grid-cols-[110px_minmax(0,1fr)]">
        <div className="hidden flex-col gap-2 border-r border-line p-3 text-[10.5px] text-ink-2 sm:flex">
          <span className="font-display text-[14px] text-ink">Bol-Register</span>
          {['Overview', 'High risk', 'Visits', 'Villages'].map((x, i) => (
            <span key={x} className={`rounded-lg px-2 py-1 ${i === 0 ? 'bg-sunk font-semibold text-ink' : ''}`}>{x}</span>
          ))}
        </div>
        <div className="min-w-0 p-3 sm:p-4">
          <p className="font-display text-[19px] leading-tight">Rapthadu PHC</p>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {[['20', 'visits', ''], ['1', 'high risk', 'text-risk'], ['0', 'unconfirmed', ''], ['5', 'due today', '']].map(([n, l, c]) => (
              <div key={l} className="min-w-0 rounded-xl border border-line bg-surface p-2">
                <p className={`font-display nums text-[20px] leading-none ${c}`}>{n}</p>
                <p className="mt-1 truncate text-[9px] text-mute">{l}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl border border-line bg-surface p-2.5">
            <p className="text-[9.5px] font-semibold text-ink-2">Visits, last 14 days</p>
            <div className="mt-2 flex h-16 items-end gap-[3px]">
              {DAYS.map((d, i) => (
                <span key={i} className="flex flex-1 flex-col-reverse overflow-hidden rounded-t-[3px]" style={{ height: `${(Math.max(d, 0.15) / max) * 100}%` }}>
                  <span className="bg-risk" style={{ height: `${d ? (RISKY[i] / d) * 100 : 0}%` }} />
                  <span className={`flex-1 ${d ? 'bg-ink' : 'bg-line'}`} />
                </span>
              ))}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-risk-line bg-risk-bg p-2.5 text-risk">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-risk-fill text-[11px] font-bold text-on-risk">!</span>
            <span className="min-w-0 flex-1 truncate text-[11px] font-semibold">Lakshmi · wife of Suresh · Gonipeta</span>
            <span className="nums text-[11px] font-semibold">150/96</span>
          </div>
        </div>
      </div>
    </div>
  )
}
