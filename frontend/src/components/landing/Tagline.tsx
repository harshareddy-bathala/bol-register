// The H1 again in the visitor's own script (the hero's language); each new
// language rises in (cube-motion, which respects reduced motion). English needs
// no second line; the space is kept so nothing jumps.
import { Rise } from 'cube-motion/react'
import { TAGLINE, type DemoLang } from './demoScript'

export default function Tagline({ lang }: { lang: DemoLang }) {
  const line = lang === 'en' ? '' : TAGLINE[lang]
  return (
    <p lang={lang} className="mt-4 min-h-[1.4em] text-[clamp(20px,2.4vw,28px)] font-medium leading-snug text-ink-2 text-balance max-sm:text-[20px]" data-testid="hero-tagline">
      <Rise key={lang} as="span" className="block">{line}</Rise>
    </p>
  )
}
