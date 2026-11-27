// Right under the hero: what a judge can try in two minutes, plus the
// promises that matter (no keys, self-hosted, open source).
import Reveal from '../../lib/Reveal'

const STEPS: [string, string][] = [
  ['Open the app', 'Chrome or Edge for voice. Any browser for samples.'],
  ['Tap the first sample', 'Telugu with English words. Two Lakshmis on file.'],
  ['Pick Ramesh’s wife, say yes', 'Or tap Yes. It turns red: BP 130/90 is high risk.'],
  ['Ask “who is due tomorrow?”', 'Hold the orb and ask, or tap the question chip.'],
  ['Open the ANM dashboard', 'The visit is there, with CSV and a print page.'],
]

const PROMISES = ['No API keys', 'One docker command', 'Self-hosted human check', 'Open source', 'Fake data only']

export default function TwoMinutes() {
  return (
    <section aria-labelledby="try-title" className="border-y border-line bg-surface">
      <div className="mx-auto max-w-[1240px] px-[max(5vw,16px)] py-12 md:py-14">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="try-title" className="font-display text-[30px] leading-none">Try it in two minutes</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-mute">
            {PROMISES.map((p) => (
              <li key={p} className="flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-mute" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <Reveal as="ol" targets="children" className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="min-w-0 border-t border-ink pt-3">
              <span className="font-display nums text-[30px] leading-none text-mute">{i + 1}</span>
              <p className="mt-2 text-body font-semibold">{title}</p>
              <p className="mt-1 text-small text-ink-2">{text}</p>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  )
}
