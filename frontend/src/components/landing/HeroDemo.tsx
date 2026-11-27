// The landing hero's picture: the real app on a phone, playing one visit on a
// loop. The orb listens while her words write in, thinks, the confirm sheet
// rises and reads back, she says yes, and the card turns red at the top of
// Today. Each lap moves to the next language until a visitor picks one.
// Under reduced motion it holds the confirm sheet still.
import { useEffect, useState } from 'react'
import MorphText from '../motion/MorphText'
import { DEMO_LANGS, LANG_ENGLISH, LANG_LABEL, demoFor, glossFor, type DemoLang } from './demoScript'
import MiniApp, { type Stage } from './MiniApp'
import PhoneFrame from './PhoneFrame'

const CAPTION: Record<Stage, string> = {
  idle: 'Hold the orb',
  listen: 'Listening',
  think: 'Understanding',
  card: 'Reading it back',
  answer: 'Listening for yes',
  saved: 'Saved · high risk on top',
}

interface Props {
  lang: DemoLang
  setLang: (f: (l: DemoLang) => DemoLang) => void
  onPick?: (l: DemoLang) => void // a visitor chose a language (not the automatic cycle)
}

export default function HeroDemo({ lang, setLang, onPick }: Props) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [picked, setPicked] = useState(false)
  const [stage, setStage] = useState<Stage>(reduce ? 'card' : 'idle')
  const [words, setWords] = useState(0)
  const [lap, setLap] = useState(0)
  const n = demoFor(lang).words.length

  // One lap: idle → words in → think → sheet reads back → yes → saved → next.
  useEffect(() => {
    if (reduce) return
    const timers: number[] = []
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    setStage('idle')
    setWords(0)
    at(700, () => setStage('listen'))
    for (let i = 0; i < n; i++) at(900 + i * 240, () => setWords(i + 1))
    const spoken = 900 + n * 240
    at(spoken + 300, () => setStage('think'))
    at(spoken + 1300, () => setStage('card'))
    at(spoken + 6300, () => setStage('answer'))
    at(spoken + 7500, () => setStage('saved'))
    at(spoken + 10500, () => {
      if (!picked) setLang((l) => DEMO_LANGS[(DEMO_LANGS.indexOf(l) + 1) % DEMO_LANGS.length])
      setLap((x) => x + 1)
    })
    return () => timers.forEach(clearTimeout)
  }, [lap, lang, picked, n, reduce, setLang])

  const choose = (l: DemoLang) => {
    setPicked(true)
    setLang(() => l)
    onPick?.(l)
    setLap((x) => x + 1)
  }

  return (
    <div className="relative flex flex-col items-center">
      {/* Hairline rings behind the phone */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[42%] -z-0 h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-line">
        <div className="absolute inset-[90px] rounded-full border border-line" />
        <div className="absolute inset-[180px] rounded-full border border-line" />
      </div>

      <PhoneFrame label={`A visit recorded by voice in ${LANG_ENGLISH[lang]}: the app hears it, reads it back, and saves it on yes`} className="z-10">
        <MiniApp lang={lang} stage={stage} words={words} live />
      </PhoneFrame>

      <p className="z-10 mt-5 flex items-center gap-2 text-caption text-mute" aria-live="off">
        <span className={`h-1.5 w-1.5 rounded-full ${stage === 'saved' ? 'bg-risk' : 'bg-ink'}`} />
        <MorphText>{`${CAPTION[stage]} · ${LANG_ENGLISH[lang]}`}</MorphText>
      </p>
      {/* What she says / what the app reads back, in English, for visitors who do not read the script. */}
      <p className="z-10 mt-1.5 min-h-[3lh] max-w-[340px] text-center text-caption leading-snug text-ink-2" data-testid="hero-gloss">
        {glossFor(lang, stage)}
      </p>

      <div className="z-10 mt-3 flex max-w-[460px] flex-wrap justify-center gap-1" role="group" aria-label="Play the demo in another language">
        {DEMO_LANGS.map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={l === lang}
            onClick={() => choose(l)}
            className={`press min-h-10 rounded-full px-3 text-[13.5px] font-medium ${
              l === lang ? 'bg-ink text-paper' : 'border border-line bg-surface text-ink-2 hover:border-ink'
            }`}
          >
            {LANG_LABEL[l]}
          </button>
        ))}
      </div>
    </div>
  )
}
