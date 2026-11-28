// The supervising nurse's side: a dark band (fixed tokens, dark in both themes), three short promises, and a
// dashboard miniature that tilts up into place as it scrolls in.
import { ArrowIcon, DownloadIcon, PrinterIcon, ShieldIcon } from '../icons'
import Button from '../ui/Button'
import AnmPreview from './AnmPreview'

const ITEMS = [
  [ShieldIcon, 'High risk first'],
  [PrinterIcon, 'Printable register'],
  [DownloadIcon, 'CSV export'],
] as const

export default function ForAnm({ onOpen }: { onOpen: () => void }) {
  return (
    <section data-pausable id="anm" className="cv-auto scroll-mt-20 overflow-hidden border-y border-band-line bg-band text-on-band">
      <div className="mx-auto max-w-[1240px] px-[max(5vw,16px)] py-24 md:py-32">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-caption font-medium uppercase tracking-[0.12em] text-on-band/60">For the ANM nurse</p>
          <h2 className="font-display mt-3 text-section">She sees it the same day.</h2>
          <ul className="mt-8 flex flex-wrap justify-center gap-2">
            {ITEMS.map(([Icon, label]) => (
              <li key={label} className="flex min-h-10 items-center gap-2 rounded-full border border-on-band/20 px-4 text-small">
                <Icon className="h-4 w-4" /> {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="sd-tilt mx-auto mt-14 max-w-[880px]">
          <AnmPreview />
        </div>
        <div className="mt-12 flex justify-center">
          <Button variant="inverse" size="lg" onClick={onOpen} iconEnd={<ArrowIcon className="h-5 w-5" />}>
            Open the ANM dashboard
          </Button>
        </div>
      </div>
    </section>
  )
}
