// Phones only: once the hero's buttons have scrolled away, "Try a visit" waits
// at the bottom, under her thumb. It is fixed (never moves the page) and slides
// in with transform/opacity only.
import { useEffect, useState } from 'react'
import { ArrowIcon } from '../icons'

export default function StickyCta({ onApp, onShow }: { onApp: () => void; onShow?: (on: boolean) => void }) {
  const [show, setShow] = useState(false)
  // Shown once the hero's button has scrolled up out of view, and hidden again
  // while the closing buttons or the footer are on screen (no double CTA, and
  // the footer's theme toggle stays reachable).
  useEffect(() => {
    const hero = document.querySelector('[data-testid=hero-app]')
    const ends = [document.querySelector('#closing'), document.querySelector('footer')].filter(Boolean) as Element[]
    if (!hero) return
    const state = new Map<Element, IntersectionObserverEntry>()
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) state.set(e.target, e)
      const h = state.get(hero)
      const heroGone = !!h && !h.isIntersecting && h.boundingClientRect.bottom < 0
      setShow(heroGone && !ends.some((el) => state.get(el)?.isIntersecting))
    })
    io.observe(hero)
    ends.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    onShow?.(show)
  }, [show, onShow])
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
