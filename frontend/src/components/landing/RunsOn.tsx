// What it runs on, shown instead of told: three illustrated steps (hear,
// understand, save), each with its free default and its optional upgrade, then
// the fallback: if the paid service stops, it plugs back into the free mode.
import type { CSSProperties } from 'react'
import { ArrowIcon } from '../icons'
import LiveFigure from '../illustrations/LiveFigure'
import type { FigureName } from '../illustrations/Figure'

const STEPS: [FigureName, string, string, string][] = [
  ['phone', 'Hears her', 'Browser speech', 'Sarvam Saaras'],
  ['relay', 'Understands', 'Our own parser', 'Sarvam LLM'],
  ['drawer', 'Saves the register', 'One small server', 'Nothing changes'],
]

export default function RunsOn() {
  return (
    <section data-pausable id="runs-on" className="cv-auto scroll-mt-20 border-y border-line bg-sunk">
      <div className="mx-auto max-w-[1240px] px-[max(5vw,16px)] py-[var(--section-y)]">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-section text-balance">Free to run. Better with a key.</h2>
          <p className="mt-4 text-lead text-ink-2">No keys needed. One optional key makes it sharper.</p>
        </div>

        <ol className="sd-rise mt-14 grid gap-4 md:grid-cols-3">
          {STEPS.map(([figure, title, free, keyed], i) => (
            <li key={title} style={{ '--i': i } as CSSProperties} className="relative rounded-[32px] border border-line bg-surface p-5 sm:p-6">
              <LiveFigure name={figure} label={title} className="mx-auto max-w-[220px]" />
              <p className="mt-2 flex items-center gap-2 text-[20px] font-semibold">
                <span className="nums grid h-7 w-7 place-items-center rounded-full bg-ink text-[13px] text-paper">{i + 1}</span>
                {title}
              </p>
              <dl className="mt-4 grid gap-2 text-small">
                <div className="flex items-center justify-between gap-3 rounded-full bg-sunk px-4 py-2">
                  <dt className="font-semibold">Free</dt>
                  <dd className="text-ink-2">{free}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-full border border-dashed border-line-strong px-4 py-2">
                  <dt className="font-semibold">With a key</dt>
                  <dd className="text-ink-2">{keyed}</dd>
                </div>
              </dl>
              {i < STEPS.length - 1 && (
                <ArrowIcon className="absolute -right-[18px] top-1/3 z-10 hidden h-8 w-8 rounded-full border border-line bg-paper p-1.5 text-ink md:block" />
              )}
            </li>
          ))}
        </ol>

        <div className="mt-4 grid items-center gap-4 rounded-[32px] border border-line bg-surface p-5 sm:grid-cols-[180px_1fr] sm:p-6">
          <LiveFigure name="plug" label="Unplugged from the paid service, back on the free one" className="mx-auto w-full max-w-[180px]" />
          <div>
            <p className="text-[20px] font-semibold">If a paid service gets costly or stops</p>
            <p className="mt-2 text-lead text-ink-2">It switches back to the free mode on its own. Nothing breaks, and nothing is lost.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
