// Pauses CSS animations (breathing orbs, the marquee) inside landing sections
// that are off screen: dozens of looping animations add up on a low-cost phone.
// Sections opt in with data-pausable; CSS does the pausing (index.css).
import { useEffect } from 'react'

export function usePauseOffscreen() {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) (e.target as HTMLElement).toggleAttribute('data-paused', !e.isIntersecting)
      },
      { rootMargin: '200px 0px' },
    )
    document.querySelectorAll('[data-pausable]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
}
