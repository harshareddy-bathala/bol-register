// A small live waveform from the mic level: the last few levels as bars.
// Only transform (scaleY) changes, so it stays cheap on low-cost phones.
import { useEffect, useRef, useState } from 'react'

export default function LevelBars({ level, bars = 18 }: { level: number; bars?: number }) {
  const hist = useRef<number[]>(Array(bars).fill(0))
  const [, tick] = useState(0)
  useEffect(() => {
    hist.current = [...hist.current.slice(1), level]
    tick((n) => n + 1)
  }, [level])
  return (
    <span className="flex h-6 items-center gap-[3px]" aria-hidden>
      {hist.current.map((v, i) => (
        <span
          key={i}
          className="block h-full w-[3px] origin-center rounded-full bg-ink transition-transform duration-100"
          style={{ transform: `scaleY(${Math.max(0.12, Math.min(1, v * 1.4))})` }}
        />
      ))}
    </span>
  )
}
