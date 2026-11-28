// Closing call to action: the orb, one line, the 30-second path, both doors.
import { ArrowIcon } from '../icons'
import Orb from '../motion/Orb'
import Button from '../ui/Button'

const PATH = ['Tap “Try a visit”', 'Tap “Skip”', 'Tap a sample, or hold the mic in Chrome']

export default function Closing({ onApp, onAnm }: { onApp: () => void; onAnm: () => void }) {
  return (
    <section id="closing" data-pausable className="cv-auto border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center px-[max(5vw,16px)] py-[var(--section-y)] text-center">
        <div className="sd-grow"><Orb state="rest" size={136} /></div>
        <h2 className="font-display mt-10 max-w-3xl text-section">Try it in 30 seconds.</h2>
        <ol className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-small text-ink-2">
          {PATH.map((p, i) => (
            <li key={p} className="flex items-center gap-2">
              <span className="nums grid h-6 w-6 place-items-center rounded-full border border-line-strong text-[12px] font-semibold text-ink">{i + 1}</span>
              {p}
            </li>
          ))}
        </ol>
        <div className="mt-10 flex w-full flex-wrap justify-center gap-3 max-sm:flex-col" data-cta-end>
          <Button size="lg" onClick={onApp} iconEnd={<ArrowIcon className="h-5 w-5" />}>Try a visit — 30 s</Button>
          <Button size="lg" variant="secondary" onClick={onAnm}>See the ANM dashboard</Button>
        </div>
        <p className="mt-3 text-caption text-mute">No sign-up · a one-second check first</p>
        <p className="mt-5 max-w-xl text-caption text-mute">
          Works with no API keys. Sample data only: fake people, a prototype, not for clinical use. Chrome or Edge for voice;
          samples work in any browser.
        </p>
      </div>
    </section>
  )
}
