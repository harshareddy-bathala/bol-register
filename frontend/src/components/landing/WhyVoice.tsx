// Why voice comes first (not typing): four short cards in the Privacy card style.
import Reveal from '../../lib/Reveal'
import { BabyIcon, ChatIcon, KeyboardIcon, MicIcon } from '../icons'

const REASONS = [
  [BabyIcon, 'Hands busy', 'At the door she holds a BP cuff, tablets or a baby. One button, no typing.'],
  [KeyboardIcon, 'A low-end phone', 'Typing Telugu on a small, cheap phone is slow. Speaking takes seconds, even on a weak signal.'],
  [ChatIcon, 'Forms are English-first', 'She thinks in her language. She speaks the way she talks, English words like BP and tablets included.'],
  [MicIcon, 'She already says it', 'She already tells the family and the nurse what she found. The app just listens and writes.'],
] as const

export default function WhyVoice() {
  return (
    <section data-pausable id="why-voice" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <div className="max-w-2xl">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">Why voice comes first</p>
        <h2 className="font-display mt-3 text-section">She already says it out loud.</h2>
      </div>
      <Reveal as="ul" targets="children" className="mt-12 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {REASONS.map(([Icon, title, line]) => (
          <li key={title} className="flex flex-col rounded-[24px] border border-line bg-surface p-4 sm:rounded-[28px] sm:p-6">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-sunk"><Icon className="h-5 w-5" /></span>
            <p className="mt-5 text-[16px] font-semibold leading-tight sm:mt-8 sm:text-[19px]">{title}</p>
            <p className="mt-2 text-small text-ink-2">{line}</p>
          </li>
        ))}
      </Reveal>
    </section>
  )
}
