// The landing hero's picture: the product working, on a loop. The orb listens
// while the golden Telugu sentence writes itself in, thinks, then the words
// become a register card that it reads back; she says "అవును" and it is saved.
// Under reduced motion it shows the finished card and holds still.
import { useEffect, useState, type ReactNode } from 'react'
import { PRACTICE } from '../../samples'
import { AlertIcon, CalendarIcon, CheckIcon, HeartIcon, PersonIcon, PillIcon, PregnantIcon } from '../icons'
import MorphText from '../motion/MorphText'
import Orb, { type OrbState } from '../motion/Orb'

type Stage = 'listen' | 'think' | 'card' | 'answer' | 'saved'
const WORDS = PRACTICE.te.split(' ')

function nextTwentieth(): string {
  const d = new Date()
  const t = new Date(d.getFullYear(), d.getMonth() + (d.getDate() >= 20 ? 1 : 0), 20)
  return t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

const CAPTION: Record<Stage, string> = {
  listen: 'Listening',
  think: 'Understanding',
  card: 'Reading it back',
  answer: 'Listening for yes',
  saved: 'Saved to the register',
}

export default function HeroDemo() {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [stage, setStage] = useState<Stage>(reduce ? 'saved' : 'listen')
  const [words, setWords] = useState(reduce ? WORDS.length : 0)
  const [level, setLevel] = useState(0)
  const [loop, setLoop] = useState(0)

  // One lap: words in (listen) → think → card → answer → saved → again.
  useEffect(() => {
    if (reduce) return
    const timers: number[] = []
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    setStage('listen')
    setWords(0)
    WORDS.forEach((_, i) => at(350 + i * 260, () => setWords(i + 1)))
    const spoken = 350 + WORDS.length * 260
    at(spoken + 300, () => setStage('think'))
    at(spoken + 1300, () => setStage('card'))
    at(spoken + 5200, () => setStage('answer'))
    at(spoken + 6400, () => setStage('saved'))
    at(spoken + 9400, () => setLoop((n) => n + 1))
    return () => timers.forEach(clearTimeout)
  }, [loop, reduce])

  // A believable mic level while "listening".
  useEffect(() => {
    if (stage !== 'listen' && stage !== 'answer') return setLevel(0)
    const id = window.setInterval(() => setLevel((l) => l * 0.4 + (Math.random() < 0.2 ? 0.1 : 0.35 + Math.random() * 0.65) * 0.6), 110)
    return () => clearInterval(id)
  }, [stage])

  const orb: OrbState = stage === 'listen' || stage === 'answer' ? 'listening' : stage === 'think' ? 'thinking' : stage === 'card' ? 'speaking' : 'saved'
  const showCard = stage === 'card' || stage === 'answer' || stage === 'saved'

  return (
    <div className="relative overflow-hidden rounded-[32px] border border-line bg-surface p-5 sm:p-7" aria-label="A short demo of a visit being recorded by voice" role="img">
      <div className="flex items-center gap-4">
        <Orb state={orb} size={76} level={level} tone={showCard ? 'risk' : undefined} vtName="orb" />
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-mute">
            <MorphText>{CAPTION[stage]}</MorphText>
          </p>
          <p className="mt-0.5 text-[15px] text-ink-2">Telugu with English words</p>
        </div>
      </div>

      {/* What she said */}
      <p className="mt-5 min-h-[84px] text-[19px] leading-relaxed text-ink sm:text-[21px]" lang="te">
        {WORDS.slice(0, words).join(' ')}
        {stage === 'listen' && <span className="ml-0.5 inline-block h-5 w-[2px] translate-y-1 animate-pulse bg-ink align-baseline" />}
      </p>

      {/* What the register gets: a ghost card from the start, values morph in */}
      <div className={`mt-4 rounded-[22px] border transition-colors duration-500 ${showCard ? 'border-risk-line bg-paper' : 'border-dashed border-line-strong'}`}>
        <div
          className={`flex items-center gap-2 rounded-t-[21px] px-4 py-2.5 text-[13.5px] font-semibold transition-colors duration-500 ${
            showCard ? 'bg-risk text-surface' : 'bg-sunk text-mute'
          }`}
        >
          {showCard ? <AlertIcon className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-mute" />}
          <MorphText>{showCard ? 'High risk · tell the ANM today' : 'New register entry'}</MorphText>
        </div>
        <ul className="divide-y divide-line px-4">
          <Row on={showCard} icon={<PersonIcon className="h-4 w-4" />} label="Beneficiary" value="Lakshmi · Ramesh's wife" />
          <Row on={showCard} icon={<PregnantIcon className="h-4 w-4" />} label="Pregnancy" value="8 months" />
          <Row on={showCard} icon={<HeartIcon className="h-4 w-4" />} label="BP" value="130/90" risk />
          <Row on={showCard} icon={<PillIcon className="h-4 w-4" />} label="Tablets" value="Iron (IFA) — given" />
          <Row on={showCard} icon={<CalendarIcon className="h-4 w-4" />} label="Next checkup" value={nextTwentieth()} />
        </ul>
      </div>

      <div className="mt-4 flex min-h-11 items-center justify-between gap-3">
        <p className="text-[14px] text-ink-2" lang="te">
          {stage === 'card' && 'లక్ష్మి, ఎనిమిది నెలలు, BP 130/90… సరేనా?'}
          {(stage === 'answer' || stage === 'saved') && (
            <span className="rounded-full bg-ink px-3.5 py-1.5 text-paper">అవును</span>
          )}
        </p>
        {stage === 'saved' && (
          <span className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
            <CheckIcon className="h-5 w-5" /> Saved
          </span>
        )}
      </div>
    </div>
  )
}

function Row({ icon, label, value, risk, on }: { icon: ReactNode; label: string; value: string; risk?: boolean; on: boolean }) {
  const red = risk && on
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors duration-500 ${red ? 'bg-risk-bg text-risk' : 'bg-sunk text-ink'}`}>{icon}</span>
      <span className="w-24 shrink-0 text-[13px] text-mute sm:w-28">{label}</span>
      <span className={`nums min-w-0 flex-1 truncate text-[15px] font-semibold ${red ? 'text-risk' : on ? 'text-ink' : 'text-line-strong'}`}>
        <MorphText>{on ? value : '—'}</MorphText>
      </span>
    </li>
  )
}
