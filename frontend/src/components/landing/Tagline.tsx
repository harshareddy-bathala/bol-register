// The H1 again in her script, only once she has picked an Indian language. All
// five lines share one box (StableText), so switching between them never moves
// the page; English (the default) shows nothing.
import { TAGLINE, type DemoLang } from './demoScript'
import StableText from './StableText'

const LANGS = Object.keys(TAGLINE) as Exclude<DemoLang, 'en'>[]

export default function Tagline({ lang, show }: { lang: DemoLang; show: boolean }) {
  if (!show || lang === 'en') return null
  return (
    <p className="mt-3 text-[clamp(19px,2.4vw,28px)] font-medium leading-snug text-ink-2" data-testid="hero-tagline">
      <StableText variants={LANGS.map((l) => TAGLINE[l])} langs={LANGS} active={LANGS.indexOf(lang)} />
    </p>
  )
}
