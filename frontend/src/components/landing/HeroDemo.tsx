// The landing hero's picture: the real app on a phone, playing one visit on a
// loop. The orb listens while her words write in, thinks, the confirm sheet
// rises and reads back, she says yes, and the card turns red at the top of
// Today. Each lap moves to the next language until a visitor picks one.
// Under reduced motion it holds the confirm sheet still. "Say your own visit"
// pauses the loop and shows the real parser's result on the same phone.
import { useEffect, useRef, useState } from 'react'
import { PlayIcon } from '../icons'
import MorphText from '../motion/MorphText'
import { resultView } from './cardView'
import DemoLangChips from './DemoLangChips'
import { DEMO_LANGS, LANG_ENGLISH, demoFor, glossFor, type DemoLang } from './demoScript'
import MiniApp, { type Stage } from './MiniApp'
import PhoneFrame from './PhoneFrame'
import SayPanel, { SayButton } from './SayPanel'
import { useDemoVoice } from './useDemoVoice'
import { useSayYourself } from './useSayYourself'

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
  const say = useSayYourself(lang)
  const paused = say.phase !== 'off'
  const voice = useDemoVoice()

  // Speech stops when the loop moves on, the language changes, or her own try starts.
  useEffect(() => {
    voice.stop()
    voice.clear()
  }, [lap, lang, say.phase]) // eslint-disable-line react-hooks/exhaustive-deps

  // One lap: idle → words in → think → sheet reads back → yes → saved → next.
  useEffect(() => {
    if (reduce || paused) return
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
  }, [lap, restart, lang, picked, n, reduce, paused, setLang])

  // Her own try drives the phone while it is open.
  const shown: Stage = !paused ? stage : say.phase === 'listening' ? 'listen' : say.phase === 'thinking' ? 'think' : say.phase === 'result' ? 'card' : 'idle'
  // Her own try is shown and spoken in the language it was read in (English text -> English card).
  const viewLang: DemoLang = say.phase === 'result' && say.result ? ((say.result.language as DemoLang) || lang) : lang
  const view = say.phase === 'result' && say.result ? resultView(say.result, viewLang) : undefined
  const readback = view ? view.readback : demoFor(lang).readback
  const ownCaption = say.phase === 'result'
    ? `Read by the built-in parser · ${(say.took.ms / 1000).toFixed(say.took.ms < 1000 ? 2 : 1)} s`
    : `${say.phase === 'thinking' ? 'Understanding' : say.phase === 'listening' ? 'Listening' : 'Your own visit'}${say.phase === 'listening' ? ` · ${LANG_ENGLISH[lang]}` : ''}`
  const caption = paused ? ownCaption : `${CAPTION[stage]} · ${LANG_ENGLISH[lang]}`
  const noVoice = voice.noVoice === viewLang

  // Her result comes into view in the middle of the screen, clear of the sticky nav.
  const phone = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (say.phase !== 'result') return
    phone.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }, [say.phase, say.took.n, reduce])

  // One control row: what is happening · hear it · say your own. On a phone it
  // sits above the phone, so "Say your own" is near the first screen.
  const controls = (where: string) => (
    <div className={`z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-caption text-mute ${where}`}>
      <p className="flex items-center gap-2" aria-live="off" data-testid="hero-status">
        <span className={`h-1.5 w-1.5 rounded-full ${shown === 'saved' ? 'bg-risk' : 'bg-ink'}`} />
        <MorphText>{caption}</MorphText>
      </p>
      <button
        type="button"
        onClick={() => (voice.playing ? voice.stop() : voice.speak(readback, viewLang))}
        aria-label={`Hear the read-back in ${LANG_ENGLISH[lang]}`}
        className="press inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 font-medium text-ink hover:border-ink"
        data-testid="hear-it"
      >
        <PlayIcon className="h-3.5 w-3.5" /> {voice.playing ? 'Stop' : 'Hear it'}
      </button>
      {(say.phase === 'off' || say.phase === 'listening') && <SayButton say={say} />}
    </div>
  )

  return (
    <div className="relative flex flex-col items-center">
      {/* Hairline rings behind the phone */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[42%] -z-0 h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-line">
        <div className="absolute inset-[90px] rounded-full border border-line" />
        <div className="absolute inset-[180px] rounded-full border border-line" />
      </div>

      {controls('mb-4 sm:hidden')}
      <div ref={phone} className="z-10 w-full scroll-mt-[84px]">
        <PhoneFrame label={`A visit recorded by voice in ${LANG_ENGLISH[lang]}: the app hears it, reads it back, and saves it on yes`}>
          <MiniApp
            lang={viewLang}
            stage={shown}
            words={words}
            live
            view={view}
            revealKey={say.took.n}
            heardText={paused && (say.phase === 'listening' || say.phase === 'thinking') ? say.text || '…' : undefined}
          />
        </PhoneFrame>
      </div>

      {controls('mt-3 max-sm:hidden')}
      {noVoice && say.phase !== 'result' && (
        <p className="z-10 mt-2 text-caption text-mute" role="status" data-testid="no-voice">No {LANG_ENGLISH[lang]} voice in this browser — read it on the phone</p>
      )}

      {/* What she says / what the app reads back, in English, for visitors who do not read the script. */}
      {!paused && (
        <p className="z-10 mt-2 min-h-[2lh] max-w-[460px] text-center text-[14px] leading-snug text-ink-2" data-testid="hero-gloss">
          {glossFor(lang, stage)}
        </p>
      )}

      <SayPanel say={say} lang={viewLang} noVoice={noVoice} />

      <DemoLangChips lang={lang} onChoose={onChoose} className="z-10 mt-3 max-w-[480px] justify-center max-sm:hidden lg:flex-nowrap" />
    </div>
  )
}
