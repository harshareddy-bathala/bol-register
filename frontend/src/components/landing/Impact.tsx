// Pilot targets as one ruled strip of big numbers (goals, not results), and the
// main risk said in one line.
import type { CSSProperties } from 'react'

const TARGETS = [
  ['50%', 'less time on paperwork'],
  ['90%', 'of visits recorded the same day'],
  ['95%', 'of high-risk readings reach the nurse within a day'],
  ['98%', 'of fields right after her “yes”'],
  ['70%', 'of ASHAs still using it after a month'],
] as const

export default function Impact() {
  return (
    <section data-pausable id="impact" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] py-[var(--section-y)]">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-section text-balance">What a pilot should prove.</h2>
        <p className="mt-4 text-lead text-ink-2">Goals for a first pilot. Not results yet.</p>
      </div>
      <ul className="sd-rise mt-14 grid grid-cols-2 border-t border-line lg:grid-cols-5">
        {TARGETS.map(([figure, line], i) => (
          <li
            key={line}
            style={{ '--i': i } as CSSProperties}
            className="border-b border-line px-4 py-7 text-center last:col-span-2 max-lg:odd:not-last:border-r lg:last:col-span-1 lg:not-last:border-r"
          >
            <p className="font-display nums text-[clamp(48px,6vw,80px)] leading-none">{figure}</p>
            <p className="mx-auto mt-3 max-w-[180px] text-small text-ink-2">{line}</p>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-8 flex max-w-2xl items-start justify-center gap-3 text-center text-small text-ink-2">
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-wait" aria-hidden />
        <span><strong className="font-semibold text-ink">The main risk:</strong> free browser speech may mishear rural accents. That is why nothing saves without her “yes”, and the pilot checks every field.</span>
      </p>
    </section>
  )
}
