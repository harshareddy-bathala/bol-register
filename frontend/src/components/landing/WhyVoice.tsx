// Why voice, not typing: an editorial split. The question stays in view on the
// left (wide screens) while four plain answers pass on the right. No cards.
import type { CSSProperties } from 'react'
import { BabyIcon, ChatIcon, KeyboardIcon, MicIcon } from '../icons'

const REASONS = [
  [BabyIcon, 'Her hands are busy.', 'A BP cuff, tablets, a baby. One button is all she can spare.'],
  [KeyboardIcon, 'Her phone is basic.', 'Typing Telugu on a small screen is slow. Talking is not.'],
  [ChatIcon, 'The forms are in English.', 'She speaks the way she talks, English words and all.'],
  [MicIcon, 'She already says it.', 'She tells the family what she found. Now the phone listens too.'],
] as const

export default function WhyVoice() {
  return (
    <section data-pausable id="why-voice" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <div className="grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="font-display text-section">Why talk, not type?</h2>
          <p className="mt-4 max-w-sm text-lead text-ink-2">Because typing does not fit her day.</p>
        </div>
        <ol className="sd-rise border-t border-line">
          {REASONS.map(([Icon, title, line], i) => (
            <li key={title} style={{ '--i': i } as CSSProperties} className="flex gap-5 border-b border-line py-7 sm:gap-7 sm:py-9">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-paper"><Icon className="h-5 w-5" /></span>
              <div>
                <p className="text-[clamp(20px,2.4vw,26px)] font-semibold leading-tight">{title}</p>
                <p className="mt-2 text-lead text-ink-2">{line}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
