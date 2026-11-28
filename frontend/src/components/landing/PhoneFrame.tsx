// A drawn phone (no image), close to a real handset: a brushed-metal rim with
// highlights, a thin black bezel, side buttons, the camera island, a status bar,
// a faint glass reflection, and a screen that holds a live mini version of the
// app. `crop` shows only the bottom of the screen, for small inline demos.
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  crop?: boolean
  className?: string
  label: string
}

/** Side buttons as [side, top %, height %]: action and volume on the left, power on the right. */
const BUTTONS: ['l' | 'r', number, number][] = [
  ['l', 17, 5],
  ['l', 25, 9.5],
  ['l', 36.5, 9.5],
  ['r', 29, 14],
]

export default function PhoneFrame({ children, crop, className = '', label }: Props) {
  return (
    <div role="img" aria-label={label} className={`relative mx-auto w-full max-w-[320px] lg:max-w-[300px] ${className}`}>
      {!crop &&
        BUTTONS.map(([side, top, h]) => (
          <span
            key={`${side}${top}`}
            aria-hidden
            className={`phone-key absolute w-[3px] ${side === 'l' ? '-left-[2px] rounded-l-[2px]' : '-right-[2px] rounded-r-[2px]'}`}
            style={{ top: `${top}%`, height: `${h}%` }}
          />
        ))}
      <div className="phone-rim rounded-[50px] p-[3px]">
        <div className="rounded-[47px] bg-[#050505] p-[7px]">
          <div className={`relative overflow-hidden rounded-[40px] bg-paper text-ink ${crop ? 'h-[440px]' : 'aspect-[9/19.5]'}`}>
            {!crop && (
              <div className="absolute inset-x-0 top-0 z-30 flex h-9 items-center justify-between px-6 text-[11px] font-semibold text-ink" aria-hidden>
                <span className="nums">10:24</span>
                {/* The camera island: a pill with a lens glint */}
                <span className="absolute left-1/2 top-[7px] flex h-[24px] w-[30%] -translate-x-1/2 items-center justify-end rounded-full bg-[#050505] pr-[9px]">
                  <span className="h-[7px] w-[7px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#3b4a63,#0b0d12_70%)]" />
                </span>
                <span className="flex items-center gap-1">
                  <span className="flex items-end gap-[2px]">
                    {[4, 6, 8, 10].map((h, i) => (
                      <span key={h} className={`w-[3px] rounded-sm ${i < 2 ? 'bg-ink' : 'bg-line-strong'}`} style={{ height: h }} />
                    ))}
                  </span>
                  <span className="ml-1 h-[10px] w-[20px] rounded-[3px] border border-ink p-[1px]">
                    <span className="block h-full w-3/5 rounded-[1px] bg-ink" />
                  </span>
                </span>
              </div>
            )}
            {children}
            {/* Glass: a faint diagonal reflection over the whole screen */}
            <span aria-hidden className="phone-glass pointer-events-none absolute inset-0 z-40" />
          </div>
        </div>
      </div>
    </div>
  )
}
