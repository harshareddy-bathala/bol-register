// The problem in figures (only ones we can link), then who it is for. Follows the
// "An ASHA worker's day" statement. Cards reuse the Privacy section's style.
import Reveal from '../../lib/Reveal'
import { GridIcon, PersonIcon } from '../icons'
import { SOURCES } from './links'
import SourceLink from './SourceLink'

const FACTS = [
  {
    figure: 'Nearly 10 lakh',
    line: 'ASHA workers keep India’s village health records, one home visit at a time.',
    sources: [SOURCES.hpp, SOURCES.pib],
  },
  {
    figure: '10+ registers',
    line: 'In most places one ASHA keeps more than ten registers, one for each kind of incentive.',
    sources: [SOURCES.hpp],
  },
  {
    figure: '5 times',
    line: '“The entry of a single name has to be done in five registers.” — an ASHA in Maharashtra',
    sources: [SOURCES.hpp],
  },
]

const WHO = [
  [PersonIcon, 'The ASHA', 'Main user', 'A village health worker with a low-cost Android phone and a weak signal. She speaks her own language, mixed with English, and records every home visit: pregnant women, new mothers, newborns.'],
  [GridIcon, 'The ANM nurse', 'Dashboard', 'Supervises several ASHAs. Sees high-risk mothers first, the visits table, a printable register and a CSV export, the same day.'],
] as const

export default function Problem() {
  return (
    <section data-pausable id="problem" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <div className="max-w-2xl">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">The problem</p>
        <h2 className="font-display mt-3 text-section">Ten registers. One name, five times.</h2>
      </div>
      <Reveal as="ul" targets="children" className="mt-12 grid gap-3 sm:gap-4 md:grid-cols-3">
        {FACTS.map((f) => (
          <li key={f.figure} className="flex flex-col rounded-[24px] border border-line bg-surface p-5 sm:rounded-[28px] sm:p-6">
            <p className="font-display text-[clamp(40px,5vw,56px)] leading-none">{f.figure}</p>
            <p className="mt-4 text-small text-ink-2">{f.line}</p>
            <p className="mt-auto flex flex-wrap gap-x-4 pt-2">
              {f.sources.map((s) => <SourceLink key={s.url} {...s} />)}
            </p>
          </li>
        ))}
      </Reveal>
      <p className="mt-6 max-w-3xl text-lead text-ink-2">
        The writing happens at night (“There are times I’m working until midnight to complete records”), incentive claims are
        built from these registers, and payments are often late. A high BP reading written up at night reaches the nurse late too.
      </p>
      <p className="mt-1 flex flex-wrap gap-x-4">
        <SourceLink {...SOURCES.newlines} />
        <SourceLink {...SOURCES.hpp} />
      </p>

      <h3 className="mt-16 text-caption font-medium uppercase tracking-[0.12em] text-mute">Who it is for</h3>
      <Reveal as="ul" targets="children" className="mt-5 grid gap-3 sm:gap-4 md:grid-cols-2">
        {WHO.map(([Icon, who, role, line]) => (
          <li key={who} className="flex gap-4 rounded-[24px] border border-line bg-surface p-5 sm:rounded-[28px] sm:p-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sunk"><Icon className="h-5 w-5" /></span>
            <div>
              <p className="text-[19px] font-semibold leading-tight">
                {who} <span className="ml-1 text-caption font-medium text-mute">{role}</span>
              </p>
              <p className="mt-2 text-small text-ink-2">{line}</p>
            </div>
          </li>
        ))}
      </Reveal>
    </section>
  )
}
