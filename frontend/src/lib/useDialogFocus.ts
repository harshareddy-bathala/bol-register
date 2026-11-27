// Keyboard and screen-reader focus for a dialog: on open, focus moves into it
// (to `initial`, else the dialog itself); Tab and Shift+Tab stay inside; on close,
// focus goes back to whatever opened it (a button, a sample, the orb).
import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement)
}

export function useDialogFocus(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  initial?: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // After the dialog has rendered (and its rise has started).
    const frame = requestAnimationFrame(() => {
      const root = ref.current
      if (!root || root.contains(document.activeElement)) return
      ;(initial?.current ?? root).focus({ preventScroll: true })
    })
    const trap = (e: KeyboardEvent) => {
      const root = ref.current
      if (e.key !== 'Tab' || !root) return
      const els = focusables(root)
      if (!els.length) {
        e.preventDefault()
        root.focus()
        return
      }
      const first = els[0]
      const last = els[els.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === root || !root.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !root.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', trap)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown', trap)
      // Back to the opener, if it is still on the page. If the dialog replaced it
      // (e.g. a sample tapped inside the samples sheet), go to the visible mic orb,
      // so a keyboard user is not sent back to the top of the page.
      if (opener && opener.isConnected && opener !== document.body) opener.focus({ preventScroll: true })
      else if (!document.querySelector('[role="dialog"]')) {
        const orb = [...document.querySelectorAll<HTMLElement>('[data-testid="mic-button"]')].find((el) => el.offsetParent !== null)
        orb?.focus({ preventScroll: true })
      }
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
}
