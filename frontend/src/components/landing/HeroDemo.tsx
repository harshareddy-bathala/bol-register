// The landing hero's picture: the real app on a phone, playing one visit on a
// loop. The orb listens while her words write in, thinks, the confirm sheet
// rises and reads back, she says yes, and the card turns red at the top of
// Today. Each lap moves to the next language (all six) until a visitor picks
// one. Under reduced motion it holds the confirm sheet still. Nothing here asks
// for the microphone; "Hear it" only uses the browser's voice.
// Every changing line sits in a StableText box, so nothing on the page moves.
import { useEffect, useState } from 'react'
import { useAfterLoad } from '../../lib/useAfterLoad'
import { PlayIcon } from '../icons'
import DemoLangChips from './DemoLangChips'
import { DEMO_LANGS, GLOSS_STAGES, LANG_ENGLISH, demoFor, glossFor, type DemoLang } from './demoScript'
import MiniApp, { type Stage } from './MiniApp'
import PhoneFrame from './PhoneFrame'
import StableText from './StableText'
import { useDemoVoice } from './useDemoVoice'

/** Tablet and wider: the phone keeps its real 300 px layout and is scaled as one
 * picture to fit the screen's height (shrinking its width instead would make the
 * mini app's cards overlap). 150 px leaves room for the status line under it. */
function usePhoneZoom(): number {
  const [k, setK] = useState(1)
  useEffect(() => {
    const fit = () => {
      if (!window.matchMedia('(min-width: 768px)').matches) return setK(1)
      const nav = (document.querySelector('header') as HTMLElement | null)?.offsetHeight ?? 69
      const tall = 300 * (19.5 / 9) + 20 // the phone at full size, rim included
      setK(Math.max(0.55, Math.min(1, (window.innerHeight - nav - 150) / tall)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return k
}

const STAGES: Stage[] = ['idle', 'listen', 'think', 'card', 'answer', 'saved']
const CAPTION: Record<Stage, string> = {
  idle: 'Hold the orb',
  listen: 'Listening',
  think: 'Understanding',
  card: 'Reading it back',
  answer: 'Listening for yes',
  saved: 'Saved · high risk on top',
}
// Every caption in every language, so the status box keeps one width.
const CAPTIONS = DEMO_LANGS.flatMap((l) => STAGES.map((s) => `${CAPTION[s]} · ${LANG_ENGLISH[l]}`))

interface Props {
  lang: DemoLang
  setLang: (f: (l: DemoLang) => DemoLang) => void
  picked: boolean // a visitor chose a language: stop cycling
  restart: number // bumps when she picks, so the lap starts over
  onChoose: (l: DemoLang) => void
}

export default function HeroDemo({ lang, setLang, picked, restart, onChoose }: Props) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [stage, setStage] = useState<Stage>(reduce ? 'card' : 'idle')
  const [words, setWords] = useState(0)
  const [lap, setLap] = useState(0)
  const n = demoFor(lang).words.length
  const voice = useDemoVoice()
  const zoom = usePhoneZoom()

  // Speech stops when the loop moves on or the language changes.
  useEffect(() => {
    voice.stop()
    voice.clear()
  }, [lap, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  // One lap: idle → words in → think → sheet reads back → yes → saved → next.
  // The first lap waits until the page has loaded and gone idle, so the loop
  // never competes with a slow phone's first render (the idle frame shows meanwhile).
  const ready = useAfterLoad()
  useEffect(() => {
    if (reduce || !ready) return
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
  }, [lap, restart, lang, picked, n, reduce, setLang, ready])

  const noVoice = voice.noVoice === lang
  // The English line under the phone: what she says / what it reads back, or
  // that this browser has no voice for the language. One box for all of them.
  const glosses = [...GLOSS_STAGES.map((s) => glossFor('te', s)), ...DEMO_LANGS.map((l) => `No ${LANG_ENGLISH[l]} voice in this browser — read it on the phone`)]
  const gloss = noVoice ? GLOSS_STAGES.length + DEMO_LANGS.indexOf(lang) : glossFor(lang, stage) ? glosses.indexOf(glossFor(lang, stage)) : -1

  return (
    <div className="relative flex flex-col items-center">
      {/* Hairline rings behind the phone */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[42%] -z-0 h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-line">
        <div className="absolute inset-[90px] rounded-full border border-line" />
        <div className="absolute inset-[180px] rounded-full border border-line" />
      </div>

      <div className="z-10 mx-auto w-full max-sm:max-w-[290px] md:w-[min(300px,100%)]" style={zoom < 1 ? { zoom } : undefined}>
        <PhoneFrame label={`A visit recorded by voice in ${LANG_ENGLISH[lang]}: the app hears it, reads it back, and saves it on yes`}>
          <MiniApp lang={lang} stage={stage} words={words} live />
        </PhoneFrame>
      </div>

      {/* What is happening · hear it (the browser's voice; no microphone) */}
      <div className="z-10 mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-caption text-mute">
        <p className="flex items-center gap-2 whitespace-nowrap" aria-live="off" data-testid="hero-status">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${stage === 'saved' ? 'bg-risk' : 'bg-ink'}`} />
          <StableText variants={CAPTIONS} active={CAPTIONS.indexOf(`${CAPTION[stage]} · ${LANG_ENGLISH[lang]}`)} />
        </p>
        <button
          type="button"
          onClick={() => (voice.playing ? voice.stop() : voice.speak(demoFor(lang).readback, lang))}
          aria-label={voice.playing ? 'Stop the read-back' : `Hear it: the read-back in ${LANG_ENGLISH[lang]}`}
          className="press inline-flex min-h-11 w-[96px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-surface font-medium text-ink hover:border-ink"
          data-testid="hear-it"
        >
          <PlayIcon className="h-3.5 w-3.5" /> {voice.playing ? 'Stop' : 'Hear it'}
        </button>
      </div>

      <p className="z-10 mt-2 w-full max-w-[460px] text-center text-[14px] leading-snug text-ink-2" role="status" data-testid="hero-gloss">
        <StableText variants={glosses} active={gloss} />
      </p>

      <DemoLangChips lang={lang} onChoose={onChoose} className="hidden" />
    </div>
  )
}
