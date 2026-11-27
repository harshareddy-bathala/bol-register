// Closing call to action: the orb, one line, both doors.
import { ArrowIcon } from '../icons'
import Orb from '../motion/Orb'
import Button from '../ui/Button'

export default function Closing({ onApp, onAnm }: { onApp: () => void; onAnm: () => void }) {
  return (
    <section className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center px-[max(5vw,16px)] py-24 text-center md:py-32">
        <Orb state="rest" size={128} />
        <h2 className="font-display mt-10 max-w-3xl text-section">Hold the orb. Say the visit.</h2>
        <p className="mt-4 max-w-xl text-lead text-ink-2">Works in Chrome or Edge with a microphone. No microphone? The app has sample visits to tap.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={onApp} iconEnd={<ArrowIcon className="h-5 w-5" />}>Open the app</Button>
          <Button size="lg" variant="secondary" onClick={onAnm}>ANM dashboard</Button>
        </div>
      </div>
    </section>
  )
}
