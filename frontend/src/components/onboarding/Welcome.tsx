// Step 0: what this is, in one line, with "hello" morphing through the
// languages. Nothing is spoken until she taps (browsers block sound before a tap).
import { useEffect, useState } from 'react'
import { tr, SUPPORTED } from '../../i18n'
import { ArrowIcon } from '../icons'
import MorphText from '../motion/MorphText'
import Orb from '../motion/Orb'
import Button from '../ui/Button'

export default function Welcome({ lang, onStart }: { lang: string; onStart: () => void }) {
  // "Hello" starts in the visitor's language and stays there ~3 s before cycling.
  const start = Math.max(0, SUPPORTED.indexOf(lang as never))
  const [i, setI] = useState(start)
  useEffect(() => {
    setI(start)
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let id = 0
    const first = window.setTimeout(() => {
      setI((n) => (n + 1) % SUPPORTED.length)
      id = window.setInterval(() => setI((n) => (n + 1) % SUPPORTED.length), 1800)
    }, 3000)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [start])
  const hello = SUPPORTED[i]
  return (
    <section className="flex flex-1 flex-col items-center justify-center text-center" aria-labelledby="ob-welcome">
      <Orb state="rest" size={150} vtName="orb" />
      <p className="font-display mt-10 text-[44px] leading-none text-ink" lang={hello} aria-hidden>
        <MorphText>{tr(hello, 'ob_hello')}</MorphText>
      </p>
      <h2 id="ob-welcome" className="mt-5 max-w-xs text-lead text-ink-2">{tr(lang, 'ob_welcome_line')}</h2>
      <Button size="lg" onClick={onStart} className="mt-10 w-full max-w-xs" iconEnd={<ArrowIcon className="h-5 w-5" />} data-testid="ob-start">
        {tr(lang, 'ob_start')}
      </Button>
    </section>
  )
}
