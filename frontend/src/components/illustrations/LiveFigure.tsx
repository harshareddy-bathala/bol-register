// A Hairline figure that plays only while it is on screen (and rests under
// reduced motion, which Hairline handles), so figures further down the landing
// page cost nothing until she scrolls to them.
import { useEffect, useRef, useState } from 'react'
import Figure, { type FigureName } from './Figure'

export default function LiveFigure({ name, label, className = '' }: { name: FigureName; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [play, setPlay] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return setSeen(true)
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setSeen(true)
      setPlay(e.isIntersecting)
    }, { rootMargin: '200px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} className={className}>
      {/* The figure's code loads only when it first comes near the screen. */}
      {seen ? <Figure name={name} label={label} play={play} /> : <div className="aspect-[5/4] w-full" aria-hidden />}
    </div>
  )
}
