// Closing call to action: one full screen under the header, the orb in the
// middle, the 30-second path, both doors. It pins in place while the footer rises
// over it; as the footer comes up the orb lifts (and shrinks) into the strip the
// footer leaves at the top, the words fade, and the header slides away (the
// footer has every link). Transform and opacity only; still under reduced motion.
import { useEffect, useRef, useState } from 'react'
import { ArrowIcon } from '../icons'
import Orb from '../motion/Orb'
import Button from '../ui/Button'

const PATH = ['Tap “Try a visit”', 'Tap “Skip”', 'Tap a sample, or hold the mic in Chrome']

interface Props {
  onApp: () => void
  onAnm: () => void
  /** True once the footer has risen far enough to cover this screen (hide the header). */
  onCovered?: (covered: boolean) => void
}

export default function Closing({ onApp, onAnm, onCovered }: Props) {
  const section = useRef<HTMLElement>(null)
  const orb = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(69)

  // Pinned just under the header; a screen too short for it pins by its bottom edge.
  useEffect(() => {
    const el = section.current
    if (!el) return
    const measure = () => {
      const header = (document.querySelector('header') as HTMLElement | null)?.offsetHeight ?? 69
      setTop(Math.min(header, window.innerHeight - el.offsetHeight))
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  // How far the footer has risen (0 → 1) drives the orb's lift and the header.
  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let covered = false
    const update = () => {
      const foot = document.querySelector('footer')
      const sec = section.current
      const o = orb.current
      const w = words.current
      if (!foot || !sec || !o || !w) return
      const f = foot.getBoundingClientRect()
      const p = Math.min(1, Math.max(0, (window.innerHeight - f.top) / f.height))
      const now = p > 0.18
      if (now !== covered) {
        covered = now
        onCovered?.(now)
      }
      if (still) return
      // Where the orb sits without any lift, and the middle of the strip left above
      // the footer when the page has ended.
      const base = sec.getBoundingClientRect().top + o.offsetTop + o.offsetHeight / 2
      const target = Math.max(64, (window.innerHeight - f.height) / 2)
      o.style.transform = `translate3d(0, ${(p * (target - base)).toFixed(1)}px, 0) scale(${(1 - 0.32 * p).toFixed(3)})`
      w.style.opacity = String(Math.max(0, 1 - p * 2.4))
      w.style.transform = `translate3d(0, ${(-48 * p).toFixed(1)}px, 0)`
    }
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [onCovered])

  return (
    <section
      ref={section}
      id="closing"
      aria-labelledby="closing-title" // a named section is a landmark (axe "region")
      data-pausable
      className="sticky z-0 flex min-h-[var(--screen)] flex-col items-center justify-center bg-surface px-[max(5vw,16px)] py-[clamp(32px,7svh,72px)] text-center"
      style={{ top }}
    >
      <div ref={orb} className="will-change-transform">
        <div className="sd-grow"><Orb state="rest" size={136} /></div>
      </div>
      <div ref={words} className="flex w-full flex-col items-center will-change-transform">
        <h2 id="closing-title" className="font-display mt-[clamp(20px,4svh,40px)] max-w-3xl text-section">Try it in 30 seconds.</h2>
        <ol className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-small text-ink-2">
          {PATH.map((p, i) => (
            <li key={p} className="flex items-center gap-2">
              <span className="nums grid h-6 w-6 place-items-center rounded-full border border-line-strong text-[12px] font-semibold text-ink">{i + 1}</span>
              {p}
            </li>
          ))}
        </ol>
        <div className="mt-[clamp(20px,4svh,40px)] flex w-full flex-wrap justify-center gap-3 max-sm:flex-col" data-cta-end>
          <Button size="lg" onClick={onApp} iconEnd={<ArrowIcon className="h-5 w-5" />}>Try a visit — 30 s</Button>
          <Button size="lg" variant="secondary" onClick={onAnm}>See the ANM dashboard</Button>
        </div>
        <p className="mt-3 text-caption text-mute">No sign-up · a one-second check first · no API keys · sample data only</p>
      </div>
    </section>
  )
}
