// Phones only: once the hero's buttons have scrolled away, "Try a visit" waits
// at the bottom, under her thumb. It is fixed (never moves the page) and slides
// in with transform/opacity only.
import { useEffect, useState } from 'react'
import { ArrowIcon } from '../icons'

export default function StickyCta({ onApp }: { onApp: () => void }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const hero = document.querySelector('[data-testid=hero-app]')?.getBoundingClientRect()
        const end = document.querySelector('[data-cta-end]')?.getBoundingClientRect()
        const endInView = !!end && end.top < window.innerHeight && end.bottom > 0
        setShow(!!hero && hero.bottom < 0 && !endInView)
      })
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [])
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 pt-3 backdrop-blur-md transition-[transform,opacity] duration-300 sm:hidden ${
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
      }`}
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))' }}
      aria-hidden={!show}
      inert={!show}
    >
      <button
        type="button"
        onClick={onApp}
        className="press flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-[17px] font-semibold text-paper"
        data-testid="sticky-app"
      >
        Try a visit — 2 min <ArrowIcon className="h-5 w-5" />
      </button>
    </div>
  )
}
