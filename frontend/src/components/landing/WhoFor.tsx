// Who it is for: two illustrated panels (her phone with the app on it, the nurse's
// laptop), one line each.
import type { CSSProperties } from 'react'
import AshaPhone from '../illustrations/AshaPhone'
import LiveFigure from '../illustrations/LiveFigure'
import type { FigureName } from '../illustrations/Figure'

const PEOPLE: [FigureName | 'asha', string, string, string][] = [
  ['asha', 'Main user', 'The ASHA', 'Speaks the visit at the door. Her phone does the writing.'],
  ['laptop', 'Dashboard', 'The ANM nurse', 'Sees every visit the same day, risky ones first.'],
]

export default function WhoFor() {
  return (
    <section data-pausable id="who" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <h2 className="font-display text-section">Made for two people.</h2>
      <ul className="sd-rise mt-10 grid gap-4 md:grid-cols-2">
        {PEOPLE.map(([figure, role, who, line], i) => (
          <li key={who} style={{ '--i': i } as CSSProperties} className="overflow-hidden rounded-[32px] border border-line bg-surface">
            {figure === 'asha'
              ? <AshaPhone label={`${who}: ${line}`} className="mx-auto max-w-[340px] px-6 pt-4" />
              : <LiveFigure name={figure} label={`${who}: ${line}`} className="mx-auto max-w-[340px] px-6 pt-4" />}
            <div className="border-t border-line p-6 sm:p-8">
              <span className="rounded-full border border-line-strong px-2.5 py-1 text-caption font-medium text-ink-2">{role}</span>
              <p className="font-display mt-4 text-[clamp(32px,4vw,44px)] leading-none">{who}</p>
              <p className="mt-3 text-lead text-ink-2">{line}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
