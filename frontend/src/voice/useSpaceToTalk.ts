// Laptop equivalent of hold-to-talk: hold Space anywhere on the page, let go to
// stop (a quick Space press listens until she pauses, like a click on the orb).
// Esc cancels. Typing in a field, or Space on another button, is left alone.
import { useEffect, useRef } from 'react'

interface Opts {
  press: () => void
  release: () => void
  cancel?: () => void
  enabled: boolean
  /** Space talks even when a button has focus (an open confirm card: Space never presses "Yes"). */
  overButtons?: boolean
}

/** Focus is somewhere Space already means something (typing, another button). */
function busyTarget(el: EventTarget | null, overButtons = false): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable || el.closest('input, textarea, select')) return true
  if (overButtons || el.closest('[data-space-talk]')) return false // the orb itself: same action
  return !!el.closest('input, textarea, select, button, a[href], [role=button], [role=switch], [role=tab], [role=option]')
}

export function useSpaceToTalk(o: Opts) {
  const latest = useRef(o)
  latest.current = o
  useEffect(() => {
    if (!o.enabled) return
    let down = false
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        down = false
        latest.current.cancel?.() // a no-op unless the mic is open
        return
      }
      if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || busyTarget(e.target, latest.current.overButtons)) return
      e.preventDefault() // no page scroll
      if (e.repeat || down) return
      down = true
      latest.current.press()
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !down) return
      e.preventDefault()
      down = false
      latest.current.release()
    }
    // A window losing focus mid-hold (alt-tab) must not leave the mic open.
    const onBlur = () => {
      if (!down) return
      down = false
      latest.current.release()
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [o.enabled])
}
