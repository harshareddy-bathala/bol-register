// "Built for when things go wrong", interactive: pick a failure and watch the
// app handle it on the phone. She speaks (words write in), the orb answers in
// Telugu (English gloss beside), and the outcome appears below.
import { useEffect, useState, type ReactNode } from 'react'
import { tr } from '../../i18n'
import Reveal from '../../lib/Reveal'
import { plain } from '../format'
import { AlertIcon, CheckIcon, CloseIcon, HeartIcon, PersonIcon, PlayIcon, WifiOffIcon } from '../icons'
import Orb from '../motion/Orb'
import SectionTitle from '../ui/SectionTitle'
import PhoneFrame from './PhoneFrame'
import { SCENARIOS, type Result, type Scenario } from './scenarioData'

const t = (k: string, v?: Record<string, string | number>) => tr('te', k, v)

export default function Scenarios() {
  const [pick, setPick] = useState(2)
  const [run, setRun] = useState(0)
  const [words, setWords] = useState(0)
  const [phase, setPhase] = useState<'say' | 'reply'>('say')
  const s = SCENARIOS[pick]
  const list = s.said ? s.said.split(' ') : []

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setWords(list.length)
      setPhase('reply')
      return
    }
    const timers: number[] = []
    setPhase('say')
    setWords(0)
    list.forEach((_, i) => timers.push(window.setTimeout(() => setWords(i + 1), 300 + i * 200)))
    timers.push(window.setTimeout(() => setPhase('reply'), 300 + Math.max(list.length, 4) * 200 + 500))
    return () => timers.forEach(clearTimeout)
  }, [pick, run]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section id="recovery" className="scroll-mt-20 border-y border-line bg-surface">
      <div className="mx-auto max-w-[1240px] px-[max(5vw,16px)] py-20 md:py-28">
        <SectionTitle
          kicker="When it goes wrong"
          title="A doorstep is loud and the signal is weak."
          lead="Every failure has a calm, spoken way out, and nothing is saved on a guess. Pick one and watch."
        />
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
          <div className="min-w-0">
            <div className="-mx-[max(5vw,16px)] flex gap-2 overflow-x-auto px-[max(5vw,16px)] pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="tablist" aria-label="Failure cases">
              {SCENARIOS.map((x, i) => (
                <button
                  key={x.id}
                  type="button"
                  role="tab"
                  aria-selected={i === pick}
                  onClick={() => { setPick(i); setRun((r) => r + 1) }}
                  className={`press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-small font-medium ${
                    i === pick ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper text-ink hover:border-ink'
                  }`}
                >
                  {x.tone === 'risk' && <span className="h-1.5 w-1.5 rounded-full bg-risk" />}
                  {x.tab}
                </button>
              ))}
            </div>
            <Reveal key={s.id} className="mt-8" role="tabpanel">
              <h3 className="font-display text-headline">{s.title}</h3>
              <p className="mt-3 max-w-xl text-lead text-ink-2">{s.text}</p>
              <dl className="mt-6 grid max-w-xl gap-3 text-small">
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-mute">She says</dt>
                  <dd lang="te" className="text-ink">{s.said || s.saidNote}</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-mute">App says</dt>
                  <dd className="text-ink">{s.gloss}</dd>
                </div>
              </dl>
              <button type="button" onClick={() => setRun((r) => r + 1)} className="press mt-6 inline-flex min-h-11 items-center gap-2 rounded-full px-1 text-small font-medium text-ink underline-offset-4 hover:underline">
                <PlayIcon className="h-4 w-4" /> Play again
              </button>
            </Reveal>
          </div>

          <PhoneFrame label={`${s.title}: ${s.gloss}`} crop className="w-full">
            <Screen s={s} words={words} phase={phase} />
          </PhoneFrame>
        </div>
      </div>
    </section>
  )
}

function Screen({ s, words, phase }: { s: Scenario; words: number; phase: 'say' | 'reply' }) {
  const said = s.said ? s.said.split(' ').slice(0, words).join(' ') : ''
  const reply = phase === 'reply'
  return (
    <div className="absolute inset-0 flex flex-col p-4" lang="te">
      <span className="font-display text-[15px] leading-none">Bol-Register</span>
      {/* What she said */}
      <div className="mt-5 flex justify-end">
        <p className={`max-w-[85%] rounded-[18px] rounded-br-md px-3.5 py-2.5 text-[13px] leading-snug ${s.said ? 'bg-ink text-paper' : 'border border-dashed border-line-strong text-mute'}`}>
          {s.said ? said || '…' : s.saidNote}
        </p>
      </div>
      {/* The app's answer */}
      <div className={`mt-4 flex items-start gap-2.5 transition-all duration-500 ${reply ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
        <Orb state={reply ? s.orb : 'rest'} tone={s.tone} size={34} icon={null} />
        <p className={`pt-1.5 text-[14px] font-semibold leading-snug ${s.tone === 'risk' ? 'text-risk' : 'text-ink'}`}>{s.reply}</p>
      </div>
      <div className={`mt-4 transition-all delay-200 duration-500 ${reply ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
        <Outcome r={s.result} />
      </div>
      <div className="mt-auto flex flex-col items-center">
        <Orb state={reply ? 'rest' : s.said ? 'listening' : 'rest'} level={reply ? 0 : 0.5} size={58} />
      </div>
    </div>
  )
}

function Outcome({ r }: { r: Result }) {
  const box = (tone: string, children: ReactNode) => <div className={`rounded-[16px] border p-3 text-[12.5px] ${tone}`}>{children}</div>
  switch (r) {
    case 'nothing':
    case 'nothing_lang':
      return (
        <div className="flex flex-col gap-2">
          {box('border-dashed border-line-strong text-mute', <span className="flex items-center gap-2"><CloseIcon className="h-4 w-4" /> Nothing saved</span>)}
          {r === 'nothing_lang' && (
            <span className="self-start rounded-full border border-line-strong px-3 py-1.5 text-[12px] font-medium">{t('switch_lang', { lang: 'हिंदी' })}</span>
          )}
        </div>
      )
    case 'namesakes':
      return (
        <div className="flex flex-col gap-1.5">
          <Person name="లక్ష్మి" sub="రమేష్ భార్య · Rapthadu" />
          <Person name="లక్ష్మి" sub="సురేష్ భార్య · Gonipeta" />
        </div>
      )
    case 'new_person':
      return box(
        'border-line bg-surface',
        <span className="flex items-center gap-2">
          <PersonIcon className="h-4 w-4" /> <b>సుజాత</b>
          <span className="ml-auto rounded-full bg-ink px-2 py-0.5 text-[10.5px] text-paper">{t('new_badge')}</span>
        </span>,
      )
    case 'waiting':
      return box(
        'border-wait-line bg-wait-bg text-wait',
        <span className="flex items-center gap-2">
          <WifiOffIcon className="h-4 w-4" /> <b>లక్ష్మి</b> · {t('pending_waiting')}
        </span>,
      )
    case 'corrected':
      return box(
        'border-risk-line bg-risk-bg',
        <span className="flex items-center gap-2 text-risk">
          <HeartIcon className="h-4 w-4" /> {t('field.bp')} <s className="text-mute">130/90</s> <b className="nums">140/90</b>
        </span>,
      )
    case 'risk':
      return box(
        'border-risk-line bg-risk-bg text-risk',
        <span className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2 font-semibold"><AlertIcon className="h-4 w-4" /> లక్ష్మి · BP 140/90</span>
          <span className="flex gap-1.5">
            <span className="rounded-full bg-risk px-2 py-0.5 text-[10.5px] text-surface">{t('risk.bp_high')}</span>
            <span className="rounded-full border border-risk-line px-2 py-0.5 text-[10.5px]">{t('risk.swelling')}</span>
            <span className="ml-auto flex items-center gap-1 text-[10.5px] font-semibold"><CheckIcon className="h-3 w-3" />{plain(t('tell_anm'))}</span>
          </span>
        </span>,
      )
  }
}

function Person({ name, sub }: { name: string; sub: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[16px] border border-line bg-surface px-3 py-2.5">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-sunk"><PersonIcon className="h-3.5 w-3.5" /></span>
      <span>
        <span className="block text-[13px] font-semibold">{name}</span>
        <span className="block text-[11px] text-mute">{sub}</span>
      </span>
    </div>
  )
}
