// A drawn phone (no image): bezel, island, status bar, and a screen that holds
// a live mini version of the app. `crop` shows only the bottom of the screen,
// for small inline demos on a phone-sized page.
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  crop?: boolean
  className?: string
  label: string
}

export default function PhoneFrame({ children, crop, className = '', label }: Props) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative mx-auto w-full max-w-[320px] lg:max-w-[300px] rounded-[46px] border border-line-strong bg-[#0b0b0b] p-[9px] shadow-[0_40px_80px_-40px_rgb(0_0_0/0.45)] ${className}`}
    >
      <div className={`relative overflow-hidden rounded-[38px] bg-paper text-ink ${crop ? 'h-[440px]' : 'aspect-[9/19]'}`}>
        {!crop && (
          <div className="absolute inset-x-0 top-0 z-30 flex h-9 items-center justify-between px-6 text-[11px] font-semibold text-ink" aria-hidden>
            <span className="nums">10:24</span>
            <span className="absolute left-1/2 top-2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#0b0b0b]" />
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
      </div>
    </div>
  )
}
