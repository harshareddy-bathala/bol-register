// Privacy and safety promises (CLAUDE.md 14), stated plainly.
import { CheckIcon } from '../icons'
import Figure from '../illustrations/Figure'
import SectionTitle from '../ui/SectionTitle'

const POINTS = [
  'Prototype with fake sample data only. Never real people.',
  'No location tracking, no analytics, no health data in logs or notifications.',
  'The human check is self-hosted proof-of-work: no third party, no tracking cookie.',
  'Browser speech recognition may send audio to the browser vendor. Production would use India-hosted speech providers.',
  'It records and flags; it never diagnoses or suggests medicines. Risk thresholds must be reviewed by a clinician against MoHFW guidance.',
]

export default function Privacy() {
  return (
    <section id="privacy" className="mx-auto grid max-w-[1240px] scroll-mt-20 items-center gap-12 px-[max(5vw,16px)] py-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:py-28">
      <Figure name="padlock" label="Privacy" intensity={0.6} className="mx-auto max-w-[400px]" />
      <div>
        <SectionTitle kicker="Privacy and safety" title="Careful with health data, by default." />
        <ul className="mt-8 flex flex-col divide-y divide-line border-y border-line">
          {POINTS.map((p) => (
            <li key={p} className="flex gap-3 py-4 text-body text-ink-2">
              <CheckIcon className="mt-1 h-5 w-5 shrink-0 text-ink" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
