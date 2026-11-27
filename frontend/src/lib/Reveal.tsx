// cube-motion's reveal (rise on first scroll into view), made safe: nothing may
// stay hidden. Content shows at once when printing, when the page cannot scroll
// far enough to reach it (the last items on a short page), or when the
// observer never fires (old browsers). Reduced motion is handled by cube-motion.
import { reveal } from 'cube-motion'
import { createElement, useEffect, useRef, type HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLElement> {
  as?: string
  targets?: 'self' | 'children'
}

export default function Reveal({ as = 'div', targets = 'self', ...rest }: Props) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let stop: (() => void) | undefined = reveal(el, { targets })
    const showAll = () => {
      stop?.()
      stop = undefined
    }
    // At the very bottom of the page every remaining item is shown.
    const atBottom = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) showAll()
    }
    window.addEventListener('beforeprint', showAll)
    window.addEventListener('scroll', atBottom, { passive: true })
    return () => {
      window.removeEventListener('beforeprint', showAll)
      window.removeEventListener('scroll', atBottom)
      // Cleanup restores opacity, so a remount never leaves items hidden.
      stop?.()
    }
  }, [targets])

  return createElement(as, { ...rest, ref })
}
