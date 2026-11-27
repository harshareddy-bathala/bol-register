// Closing call to action: the orb, one line, the two-minute path, both doors.
import { ArrowIcon } from '../icons'
import Orb from '../motion/Orb'
import Button from '../ui/Button'

const PATH = ['Open the app', 'Tap a sample', 'Say yes']

export default function Closing({ onApp, onAnm }: { onApp: () => void; onAnm: () => void }) {
  return (
    <section data-pausable className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center px-[max(5vw,16px)] py-28 text-center md:py-36">
        <div className="sd-grow"><Orb state="rest" size={136} /></div>
        <h2 className="font-display mt-10 max-w-3xl text-section">Try it in two minutes.</h2>
        <ol className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-small text-ink-2">
          {PATH.map((p, i) => (
            <li key={p} className="flex items-center gap-2">
              <span className="nums grid h-6 w-6 place-items-center rounded-full border border-line-strong text-[12px] font-semibold text-ink">{i + 1}</span>
              {p}
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={onApp} iconEnd={<ArrowIcon className="h-5 w-5" />}>Open the app</Button>
          <Button size="lg" variant="secondary" onClick={onAnm}>ANM dashboard</Button>
        </div>
        <p className="mt-5 text-caption text-mute">No API keys. Chrome or Edge for voice; samples work in any browser.</p>
      </div>
    </section>
  )
}
