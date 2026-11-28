// The problem: three big numbers in a ruled strip (no cards), one plain line,
// and the sources on one quiet line. Only figures we can link.
import type { CSSProperties } from 'react'
import { SOURCES } from './links'
import SourceLink from './SourceLink'

const FACTS = [
  ['10 lakh', 'ASHA workers in India, roughly'],
  ['10+', 'registers kept by one ASHA'],
  ['5×', 'the same name, written again'],
] as const

export default function Problem() {
  return (
    <section data-pausable id="problem" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <h2 className="font-display mx-auto max-w-3xl text-center text-section text-balance">Ten registers. One name, five times.</h2>
      <p className="mx-auto mt-5 max-w-xl text-center text-lead text-ink-2">
        Every visit is written again and again, often late at night. So her pay comes late, and so does help for a mother at risk.
      </p>
      <ul className="sd-rise mt-14 grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {FACTS.map(([figure, line], i) => (
          <li key={figure} style={{ '--i': i } as CSSProperties} className="px-4 py-8 text-center sm:py-12">
            <p className="font-display nums text-[clamp(56px,8vw,104px)] leading-none">{figure}</p>
            <p className="mt-3 text-small text-ink-2">{line}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap items-center justify-center gap-x-4 text-caption text-mute">
        <span>Sources:</span>
        <SourceLink {...SOURCES.hpp} />
        <SourceLink {...SOURCES.pib} />
        <SourceLink {...SOURCES.newlines} />
      </p>
    </section>
  )
}
