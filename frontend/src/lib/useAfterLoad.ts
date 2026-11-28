// Defer non-essential work until the page has loaded and the main thread is idle.
import { useEffect, useState } from 'react'

/** True once the page has loaded and gone idle (at most ~2 s after load). The
 * landing uses it to keep decoration off the first load on a slow phone: the
 * language chips wait to pull in the Indic fonts, the hero demo waits to loop. */
export function useAfterLoad(): boolean {
  const [late, setLate] = useState(false)
  useEffect(() => {
    let idle = 0
    const later = () => {
      const ric = typeof window.requestIdleCallback === 'function'
      idle = ric ? window.requestIdleCallback(() => setLate(true), { timeout: 2000 }) : window.setTimeout(() => setLate(true), 1000)
    }
    if (document.readyState === 'complete') later()
    else window.addEventListener('load', later, { once: true })
    return () => {
      window.removeEventListener('load', later)
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle)
      window.clearTimeout(idle)
    }
  }, [])
  return late
}
