// The problem in one sentence, lit word by word as it scrolls past
// (a CSS scroll timeline; without support every word is simply ink).
import type { CSSProperties } from 'react'

const TEXT = 'All day she walks from house to house. At night, from memory, she copies it all into the register.'

export default function Statement() {
  const words = TEXT.split(' ')
  return (
    <section data-pausable className="cv-auto mx-auto max-w-[1100px] px-[max(5vw,16px)] py-[var(--section-y)]" style={{ viewTimelineName: '--statement' } as CSSProperties}>
      <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">An ASHA worker’s day</p>
      <p className="font-display mt-6 text-[clamp(34px,5.6vw,72px)] leading-[1.08] tracking-[-0.01em] text-ink">
        {words.map((w, i) => {
          const start = 18 + (i / words.length) * 36
          return (
            <span key={i} className="sd-word" style={{ animationRange: `cover ${start}% cover ${start + 6}%` } as CSSProperties}>
              {w}{' '}
            </span>
          )
        })}
      </p>
      <p className="mt-10 flex items-center gap-3 text-lead text-ink-2">
        <span className="h-px w-10 bg-ink" />
        Bol-Register lets her say it once, at the door.
      </p>
    </section>
  )
}
