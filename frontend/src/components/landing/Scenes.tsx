// "Built for a noisy doorstep": seven failure scenes as cards. On a wide screen
// the section pins just under the header (never beneath it): the heading stays in
// a column on the left and the cards slide past it as you scroll down, so it all
// fits one screen. On a phone they are a swipeable row. Each card is one line plus
// the app's real reply.
import { useEffect, useRef, useState } from 'react'
import { useMedia } from '../../lib/useMedia'
import { ArrowIcon } from '../icons'
import Orb from '../motion/Orb'
import { SCENARIOS, sceneLines, type Scenario } from './scenarioData'
import StableText from './StableText'

const SCENE_LANGS = ['te', 'hi', 'ta']
// Every hard case in a word or two (the cards below show them in action).
const HANDLES = ['Noise', 'Accents', 'Mixed languages', 'Misheard numbers', 'Same names', 'No signal']
import SceneOutcome from './SceneOutcome'

export default function Scenes({ lang = 'te' }: { lang?: string }) {
  const reduce = useMedia('(prefers-reduced-motion: reduce)')
  // Pinned only where a card fits the screen's height below the header.
  const pin = useMedia('(min-width: 1024px) and (min-height: 600px)') && !reduce
  const section = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const lane = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState(0)

  // How far the row must travel: its width minus the screen.
  useEffect(() => {
    if (!pin) return
    const measure = () => track.current && lane.current && setShift(Math.max(0, track.current.scrollWidth - lane.current.clientWidth))
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [pin])

  // Vertical scroll through the tall section moves the row sideways.
  useEffect(() => {
    if (!pin) return
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const el = section.current
        if (!el || !track.current) return
        // Progress through the pinned stretch, measured from the header's bottom edge.
        const nav = parseFloat(getComputedStyle(el).scrollMarginTop) || 69
        const r = el.getBoundingClientRect()
        const p = Math.min(1, Math.max(0, (nav - r.top) / Math.max(1, r.height - (window.innerHeight - nav))))
        track.current.style.transform = `translate3d(${-p * shift}px,0,0)`
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [pin, shift])

  const heading = (
    <div className={pin ? 'relative z-10 flex w-[min(400px,34vw)] shrink-0 flex-col justify-center self-stretch bg-sunk pl-[max(5vw,16px)] pr-10 shadow-[24px_0_32px_-8px_var(--sunk)]' : 'mx-auto w-full max-w-[1240px] px-[max(5vw,16px)]'}>
      <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">When things go wrong</p>
      <h2 className="font-display mt-3 max-w-2xl text-section">Built for a noisy doorstep.</h2>
      <p className="mt-4 max-w-md text-lead text-ink-2">Nothing is ever saved on a guess.</p>
      <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="It handles">
        {HANDLES.map((h) => (
          <li key={h} className="rounded-full border border-line-strong bg-surface px-3 py-1.5 text-caption font-medium text-ink">{h}</li>
        ))}
      </ul>
      {!pin && <p className="mt-6 flex items-center gap-2 text-caption font-medium text-mute">Swipe through 7 cases <ArrowIcon className="h-4 w-4" /></p>}
    </div>
  )

  return (
    <section data-pausable
      id="recovery"
      ref={section}
      className="cv-auto scroll-mt-[var(--nav-h)] border-y border-line bg-sunk"
      style={pin ? { height: `calc(var(--screen) + ${shift}px)` } : undefined}
    >
      <div className={pin ? 'sticky top-[var(--nav-h)] flex h-[var(--screen)] items-center overflow-hidden' : 'py-20'}>
        {heading}
        <div ref={lane} className={pin ? 'flex min-w-0 flex-1 items-center self-stretch' : ''}>
          <div
            ref={track}
            {...(pin ? {} : { tabIndex: 0, role: 'region', 'aria-label': 'Failure cases, scroll sideways' })}
            className={`flex gap-5 will-change-transform ${pin ? 'w-max items-stretch pl-6 pr-[max(5vw,16px)]' : 'mt-10 snap-x snap-mandatory overflow-x-auto px-[max(5vw,16px)] pb-4'}`}
          >
            {SCENARIOS.map((s, i) => <SceneCard key={s.id} s={s} n={i + 1} lang={lang} />)}
          </div>
        </div>
      </div>
    </section>
  )
}

function SceneCard({ s, n, lang }: { s: Scenario; n: number; lang: string }) {
  const l = sceneLines(s, lang)
  // All three languages share each box, so a language pick never resizes the card.
  const all = SCENE_LANGS.map((x) => sceneLines(s, x))
  const at = SCENE_LANGS.indexOf(l.lang)
  return (
    <article className="flex w-[min(82vw,380px)] shrink-0 snap-center flex-col rounded-[32px] border border-line bg-surface p-6">
      <div className="flex items-center justify-between">
        <span className="nums text-caption text-mute">0{n}</span>
        {s.tone === 'risk' && <span className="h-2 w-2 rounded-full bg-risk" role="img" aria-label="High risk" />}
      </div>
      <h3 className="font-display mt-3 text-[34px] leading-none">{s.tab}</h3>
      <p className="mt-3 min-h-[48px] text-small text-ink-2">{s.line}</p>
      <div className="mt-5 flex flex-1 flex-col gap-3 rounded-[24px] bg-paper p-4" lang={l.lang}>
        <p className={`self-end rounded-[16px] rounded-br-md px-3 py-2 text-[14px] leading-snug ${l.said ? 'bg-ink text-paper' : 'border border-dashed border-line-strong text-mute'}`}>
          <StableText variants={all.map((x) => x.said || s.saidNote)} langs={SCENE_LANGS} active={at} />
        </p>
        <div className="flex items-start gap-2">
          <Orb state={s.orb} tone={s.tone} size={30} icon={null} still={s.still} />
          <div className="pt-1">
            <p className={`text-[15px] font-semibold leading-snug ${s.tone === 'risk' ? 'text-risk' : 'text-ink'}`}><StableText variants={all.map((x) => x.reply)} langs={SCENE_LANGS} active={at} /></p>
            <p className="mt-0.5 text-[12.5px] text-mute" lang="en">{s.gloss}</p>
          </div>
        </div>
        <div className="mt-auto">
          <SceneOutcome r={s.result} lang={l.lang} />
        </div>
      </div>
    </article>
  )
}
