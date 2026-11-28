// Impact as pilot targets (not results), and the main risk said plainly.
import Reveal from '../../lib/Reveal'

const TARGETS = [
  ['50%', 'less time on paperwork for each ASHA'],
  ['90%', 'of visits recorded the same day'],
  ['95%', 'of high-risk readings reach the nurse within 24 hours'],
  ['98%', 'of fields correct after her “yes”'],
  ['70%', 'of ASHAs still using it after 30 days'],
] as const

export default function Impact() {
  return (
    <section data-pausable id="impact" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <div className="max-w-2xl">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">Impact</p>
        <h2 className="font-display mt-3 text-section">What a pilot should prove.</h2>
        <p className="mt-4 text-lead text-ink-2">Targets for a first pilot with a few ASHAs and their nurse. These are goals, not results.</p>
      </div>
      <Reveal as="ul" targets="children" className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {TARGETS.map(([figure, line]) => (
          <li key={line} className="flex flex-col rounded-[24px] border border-line bg-surface p-4 last:col-span-2 sm:rounded-[28px] sm:p-6 lg:last:col-span-1">
            <p className="font-display nums text-[clamp(40px,5vw,56px)] leading-none">{figure}</p>
            <p className="mt-3 text-small text-ink-2">{line}</p>
          </li>
        ))}
      </Reveal>
      <div className="mt-6 max-w-3xl rounded-[24px] border border-wait-line bg-wait-bg p-5 text-wait sm:rounded-[28px] sm:p-6">
        <p className="text-[16px] font-semibold">The main risk, honestly</p>
        <p className="mt-1 text-small">
          Free browser speech may mishear rural accents and noisy doorsteps more than we expect. That is why nothing is saved
          without her “yes”, any field can be corrected by voice, and the pilot measures accuracy field by field before it grows.
        </p>
      </div>
    </section>
  )
}
