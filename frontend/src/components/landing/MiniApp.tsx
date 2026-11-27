// A small, faithful copy of the ASHA app's Today screen for the landing page's
// phones. It is driven by `stage` only (no data, no API): the orb listens, the
// words write in, the confirm sheet rises with the read-back, "yes" saves, and
// Lakshmi's card turns red at the top of the list. All UI text is the app's own
// i18n, so switching language switches the whole screen.
import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { tr } from '../../i18n'
import { plain } from '../format'
import { AlertIcon, CheckIcon, ChevronIcon, KindIcon, MicIcon } from '../icons'
import Orb, { type OrbState } from '../motion/Orb'
import { demoView, type CardView } from './cardView'
import { demoFor, NAMES, type DemoLang } from './demoScript'

export type Stage = 'idle' | 'listen' | 'think' | 'card' | 'answer' | 'saved'

interface Props {
  lang: DemoLang
  stage: Stage
  words?: number // how many spoken words have arrived (listen); default all
  crop?: boolean
  /** Animate the mic level (the hero only; still elsewhere, to spare slow phones). */
  live?: boolean
  /** The sheet's content: a real result ("say it yourself"); default the golden visit. */
  view?: CardView
  /** What the visitor is saying, instead of the scripted words. */
  heardText?: string
  /** Changes with each real result, so its rows reveal one after another again. */
  revealKey?: number
}

/** A believable mic level, owned here so only the orb re-renders as it moves. */
function DemoOrb({ state, size, tone, icon, live }: { state: OrbState; size: number; tone?: 'risk'; icon?: null; live?: boolean }) {
  const [level, setLevel] = useState(0.45)
  useEffect(() => {
    if (state !== 'listening' || !live) return setLevel(0.45)
    const id = window.setInterval(() => setLevel((l) => l * 0.4 + (Math.random() < 0.2 ? 0.1 : 0.35 + Math.random() * 0.65) * 0.6), 120)
    return () => clearInterval(id)
  }, [state, live])
  return <Orb state={state} size={size} level={level} tone={tone} icon={icon} />
}

export default memo(MiniApp)

function MiniApp({ lang, stage, words, crop, live, view: given, heardText, revealKey }: Props) {
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)
  const demo = demoFor(lang)
  const heard = heardText ?? demo.words.slice(0, words ?? demo.words.length).join(' ')
  const view = given ?? demoView(lang)
  const sheet = stage === 'card' || stage === 'answer'
  const saved = stage === 'saved'
  const orb: OrbState = stage === 'listen' || stage === 'answer' ? 'listening' : stage === 'think' ? 'thinking' : stage === 'card' ? 'speaking' : 'rest'
  const label = stage === 'listen' || stage === 'answer' ? t('listening') : stage === 'think' ? t('processing') : t('hold_to_speak')

  return (
    <div className={`absolute inset-0 flex flex-col ${crop ? 'pt-4' : 'pt-11'}`} lang={lang}>
      {/* Header + list */}
      <div className="px-4">
        <div className="flex items-center justify-between">
          <span className="font-display text-[15px] leading-none">Bol-Register</span>
          <span className="rounded-full border border-line px-2 py-0.5 text-[9.5px] text-mute">Voice · built-in</span>
        </div>
        <p className="mt-3 truncate text-[10.5px] text-mute">{demo.today}</p>
        <p className="font-display mt-0.5 text-[24px] leading-tight">{t('today_title')}</p>
        <p className="mt-3 text-[10.5px] font-semibold text-ink-2">{saved ? t('sec_attention') : t('sec_due')}</p>
        <ul className="mt-1.5 flex flex-col gap-1.5">
          <MiniCard lang={lang} name="lakshmi" husband="ramesh" risk={saved} />
          <MiniCard lang={lang} name="anitha" husband="naresh" />
          <MiniCard lang={lang} name="kavitha" husband="srinivas" />
        </ul>
      </div>

      {/* What she is saying, above the orb */}
      <div
        className={`absolute inset-x-3 bottom-[118px] rounded-[18px] border border-line bg-surface p-3 text-[13px] leading-snug transition-all duration-500 ${
          stage === 'listen' || stage === 'think' ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
        }`}
      >
        {heard}
        {stage === 'listen' && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-pulse bg-ink" />}
      </div>

      {/* Saved toast */}
      <div
        className={`absolute left-1/2 top-12 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[11.5px] font-semibold text-paper transition-all duration-500 ${
          saved ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}
      >
        <CheckIcon className="h-3.5 w-3.5" /> {t('saved')}
      </div>

      {/* Mic dock */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-paper via-paper to-transparent pb-5 pt-8">
        <DemoOrb state={orb} size={66} live={live} />
        <span className="mt-2 text-[11px] font-medium text-ink-2">{label}</span>
      </div>

      {/* Confirm sheet */}
      <div
        className={`absolute inset-x-0 bottom-0 top-[16%] z-10 flex flex-col overflow-hidden rounded-t-[24px] border bg-surface ${view.risk ? 'border-risk-line' : 'border-line'} transition-transform duration-700 ease-[cubic-bezier(0.2,0,0,1)] ${
          sheet ? 'translate-y-0' : 'translate-y-[105%]'
        }`}
        aria-hidden={!sheet}
      >
        {view.risk && (
          <div className="flex items-center gap-1.5 bg-risk-fill px-3.5 py-2 text-[11px] font-semibold text-on-risk">
            <AlertIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{view.risk}</span>
          </div>
        )}
        <div className="flex gap-2.5 px-3.5 pt-3">
          <DemoOrb state={stage === 'card' ? 'speaking' : 'listening'} size={30} tone={view.risk ? 'risk' : undefined} icon={null} live={live} />
          <p className="line-clamp-4 text-[11.5px] leading-snug text-ink" data-testid={given ? 'mini-readback' : undefined}>{view.readback}</p>
        </div>
        <Rows key={given ? `r${revealKey ?? 0}` : 'demo'} stagger={!!given}>
          {view.rows.map((r) => <Row key={r.key} icon={r.icon} label={r.label} value={r.value} risk={r.risk} />)}
        </Rows>
        <div className="mt-auto flex gap-2 p-3">
          <span
            className={`flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-ink text-[12.5px] font-semibold text-paper transition-transform duration-300 ${
              stage === 'answer' ? 'scale-95' : ''
            }`}
          >
            <CheckIcon className="h-3.5 w-3.5" /> {plain(t('yes_btn'))}
          </span>
          <span className="flex h-10 flex-1 items-center justify-center gap-1 rounded-full border border-line-strong text-[12.5px] font-medium">
            <MicIcon className="h-3.5 w-3.5" /> {plain(t('correct_btn'))}
          </span>
        </div>
      </div>
    </div>
  )
}

function MiniCard({ lang, name, husband, risk }: { lang: DemoLang; name: string; husband: string; risk?: boolean }) {
  return (
    <li
      className={`flex items-center gap-2 rounded-[14px] border px-2.5 py-2 transition-colors duration-700 ${
        risk ? 'border-risk-line bg-risk-bg' : 'border-line bg-surface'
      }`}
    >
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${risk ? 'bg-risk-fill text-on-risk' : 'bg-sunk text-ink'}`}>
        {risk ? <AlertIcon className="h-3.5 w-3.5" /> : <KindIcon kind="anc" className="h-3.5 w-3.5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-semibold">{NAMES[name][lang]}</span>
        <span className="block truncate text-[10px] text-mute">
          {risk ? `BP 130/90 · ${tr(lang, 'tell_anm')}` : tr(lang, 'relation.wife_of', { name: NAMES[husband][lang] })}
        </span>
      </span>
      <ChevronIcon className="h-3.5 w-3.5 shrink-0 text-mute" />
    </li>
  )
}

/** The sheet's rows. For a real result they arrive one by one (~80 ms apart):
 *  "it understood" each field. Transform and opacity only; none under reduced motion. */
function Rows({ stagger, children }: { stagger: boolean; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (!stagger || !ref.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    ;[...ref.current.children].forEach((el, i) =>
      el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], {
        duration: 280, delay: 250 + i * 80, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards',
      }),
    )
  }, [stagger])
  return <ul ref={ref} className="mt-2 divide-y divide-line px-3.5">{children}</ul>
}

function Row({ icon, label, value, risk }: { icon: ReactNode; label: string; value: string; risk?: boolean }) {
  return (
    <li className="flex items-center gap-2 py-[7px]">
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${risk ? 'bg-risk-bg text-risk' : 'bg-sunk text-ink'}`}>{icon}</span>
      <span className="w-16 shrink-0 truncate text-[10px] text-mute">{label}</span>
      <span className={`nums min-w-0 flex-1 truncate text-[12px] font-semibold ${risk ? 'text-risk' : ''}`}>{value}</span>
    </li>
  )
}
