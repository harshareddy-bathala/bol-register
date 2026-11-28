// Privacy and safety (CLAUDE.md 14) as four short cards. No top padding: it
// follows Languages directly, whose bottom padding is the gap.
import type { CSSProperties } from 'react'
import { CheckIcon, HeartIcon, ShieldIcon, WifiOffIcon } from '../icons'

const CARDS = [
  [CheckIcon, 'Fake data only', 'A prototype. No real people, ever.'],
  [WifiOffIcon, 'No tracking', 'No location, no analytics, no health data in logs.'],
  [ShieldIcon, 'Self-hosted check', 'Proof-of-work, not a third-party captcha.'],
  [HeartIcon, 'Records, never diagnoses', 'Risk rules need a clinician’s review before real use.'],
] as const

export default function Privacy() {
  return (
    <section data-pausable id="privacy" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <div className="max-w-2xl">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">Privacy and safety</p>
        <h2 className="font-display mt-3 text-section">Careful by default.</h2>
      </div>
      <ul className="sd-rise mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {CARDS.map(([Icon, title, line], i) => (
          <li key={title} style={{ '--i': i } as CSSProperties} className="flex flex-col rounded-[24px] border border-line bg-surface p-4 sm:rounded-[28px] sm:p-6">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-sunk"><Icon className="h-5 w-5" /></span>
            <p className="mt-5 text-[16px] font-semibold leading-tight sm:mt-8 sm:text-[19px]">{title}</p>
            <p className="mt-2 text-small text-ink-2">{line}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 max-w-2xl text-caption text-mute">
        Browser speech recognition may send audio to the browser vendor; production would use India-hosted speech providers.
      </p>
    </section>
  )
}
