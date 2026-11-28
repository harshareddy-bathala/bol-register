// Text that changes without moving the page. Every variant is laid out in the
// same grid cell (the others invisible), so the box is always as tall and wide
// as the longest one at the current width, in every language: no line-count
// change, no layout shift. The visible one fades in (opacity only).
import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  variants: ReactNode[]
  active: number // -1 = show nothing (the space stays)
  className?: string
  langs?: (string | undefined)[] // lang attribute per variant
  testId?: string
}

export default function StableText({ variants, active, className = '', langs, testId }: Props) {
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = box.current?.children[active] as HTMLElement | undefined
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
  }, [active])
  return (
    <span ref={box} className={`grid ${className}`} data-testid={testId}>
      {variants.map((v, i) => (
        <span
          key={i}
          lang={langs?.[i]}
          aria-hidden={i !== active}
          className={`[grid-area:1/1] ${i === active ? '' : 'invisible'}`}
        >
          {v}
        </span>
      ))}
    </span>
  )
}
