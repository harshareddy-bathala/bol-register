// Six languages: the scripts glide across the screen in big type (a continuous
// marquee), then one card that plays the sample visit in each language by itself,
// the new sentence rising in word by word. Tapping a language stops the cycle and
// keeps it; "Listen" uses the browser's voice. Off screen or under reduced motion
// nothing moves (the marquee becomes a still, wrapping row).
import { useEffect, useRef, useState } from 'react'
import { SpeakerIcon } from '../icons'
import Orb from '../motion/Orb'
import { DEMO_LANGS, LANG_ENGLISH, LANG_LABEL, demoFor, type DemoLang } from './demoScript'
import StableText from './StableText'
import { useDemoVoice } from './useDemoVoice'

const noVoiceText = (l: DemoLang) => `No ${LANG_ENGLISH[l]} voice in this browser — here’s the text above.`
const CAPTIONS = DEMO_LANGS.flatMap((l) => [`A visit, spoken in ${LANG_ENGLISH[l]}`, noVoiceText(l)])
const CYCLE_MS = 4200

interface Props {
  lang: DemoLang // the visitor's language (her pick, else her browser's)
  onChoose: (l: DemoLang) => void
}

/** One sentence per language, all in one grid cell (the box never changes size);
 * the active one's words rise in one after another (transform and opacity only). */
function Sentences({ active }: { active: number }) {
  const box = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const words = box.current?.children[active]?.querySelectorAll<HTMLElement>('[data-w]')
    if (!words || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    words.forEach((w, i) =>
      w.animate(
        [{ opacity: 0, transform: 'translateY(0.45em)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: i * 28, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' },
      ),
    )
  }, [active])
  return (
    <span ref={box} className="grid">
      {DEMO_LANGS.map((l, i) => (
        <span key={l} lang={l} aria-hidden={i !== active} className={`[grid-area:1/1] ${i === active ? '' : 'invisible'}`}>
          “{demoFor(l).said.split(' ').map((w, j) => (
            <span key={j}>{j ? ' ' : ''}<span data-w className="inline-block">{w}</span></span>
          ))}”
        </span>
      ))}
    </span>
  )
}

export default function Languages({ lang, onChoose }: Props) {
  const voice = useDemoVoice()
  const section = useRef<HTMLElement>(null)
  const [shown, setShown] = useState<DemoLang>(lang)
  const [auto, setAuto] = useState(true)
  const [inView, setInView] = useState(false)
  const noVoice = voice.noVoice === shown

  // A language picked elsewhere on the page (the hero) is kept here too.
  const firstLang = useRef(lang)
  useEffect(() => {
    if (lang === firstLang.current) return
    setShown(lang)
    setAuto(false)
  }, [lang])

  useEffect(() => {
    const el = section.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // The card moves to the next language on its own while it is on screen,
  // until she picks one (or while the voice is playing).
  useEffect(() => {
    if (!auto || !inView || voice.playing || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => setShown((l) => DEMO_LANGS[(DEMO_LANGS.indexOf(l) + 1) % DEMO_LANGS.length]), CYCLE_MS)
    return () => clearInterval(id)
  }, [auto, inView, voice.playing])

  const choose = (l: DemoLang) => {
    voice.stop()
    voice.clear()
    setAuto(false)
    setShown(l)
    onChoose(l)
  }

  const play = () => {
    if (voice.playing) return voice.stop()
    setAuto(false)
    voice.speak(demoFor(shown).said, shown)
  }

  const names = DEMO_LANGS.map((l) => LANG_LABEL[l])
  const strip = (copy: number) => (
    <span className="marquee-copy flex shrink-0 items-center" aria-hidden={copy > 0 || undefined}>
      {DEMO_LANGS.map((l, i) => (
        <span key={l} lang={l} className="flex items-center whitespace-nowrap px-[clamp(16px,3vw,40px)] text-[clamp(56px,10vw,140px)] font-medium leading-[1.25] text-ink">
          {names[i]}
          <span className="ml-[clamp(16px,3vw,40px)] h-[0.14em] w-[0.14em] rounded-full bg-line-strong" aria-hidden />
        </span>
      ))}
    </span>
  )

  return (
    <section ref={section} data-pausable id="languages" className="cv-auto scroll-mt-[var(--nav-h)] overflow-hidden py-[var(--section-y)]">
      <div className="mx-auto max-w-2xl px-[max(5vw,16px)] text-center">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">Languages</p>
        <h2 className="font-display mt-3 text-section text-balance">Her language. Her English words.</h2>
      </div>

      {/* The six scripts, gliding across in big type. Screen readers get the list once. */}
      <p className="sr-only">{names.join(', ')}</p>
      <div className="marquee mt-10 flex w-max" aria-hidden>
        {strip(0)}
        {strip(1)}
      </div>

      <div className="mx-auto mt-10 max-w-[720px] px-[max(5vw,16px)]">
        <div className="rounded-[32px] border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pick a language">
            {DEMO_LANGS.map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                aria-pressed={l === shown}
                onClick={() => choose(l)}
                className={`press min-h-11 rounded-full px-4 text-[15px] font-medium transition-colors ${l === shown ? 'bg-ink text-paper' : 'border border-line text-ink-2 hover:border-ink'}`}
              >
                {LANG_LABEL[l]}
              </button>
            ))}
          </div>
          {/* Every language's sentence shares one box: switching never moves the page. */}
          <p className="mt-8 text-[clamp(20px,2.6vw,26px)] leading-snug text-ink" aria-live="off">
            <Sentences active={DEMO_LANGS.indexOf(shown)} />
          </p>
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5">
            <p className="text-small text-mute">
              <StableText variants={CAPTIONS} active={CAPTIONS.indexOf(noVoice ? noVoiceText(shown) : `A visit, spoken in ${LANG_ENGLISH[shown]}`)} />
            </p>
            <button
              type="button"
              onClick={play}
              aria-label={`Listen in ${LANG_ENGLISH[shown]}`}
              className="press flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-ink pl-2 pr-5 text-small font-semibold text-paper"
            >
              {voice.playing ? <Orb state="speaking" size={34} icon={null} /> : <span className="grid h-8 w-8 place-items-center"><SpeakerIcon className="h-5 w-5" /></span>}
              Listen
            </button>
          </div>
          {/* A thin bar fills while the card waits to move on to the next language. */}
          {auto && (
            <div className="mt-4 h-px overflow-hidden bg-line" aria-hidden>
              <div key={shown} className={`h-full origin-left bg-ink ${inView ? 'lang-timer' : 'scale-x-0'}`} style={{ animationDuration: `${CYCLE_MS}ms` }} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
