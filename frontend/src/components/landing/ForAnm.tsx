// The supervising nurse's side, on an inverted band with a dashboard miniature.
import type { ReactNode } from 'react'
import { ArrowIcon, DownloadIcon, GridIcon, PrinterIcon, ShieldIcon } from '../icons'
import Button from '../ui/Button'
import AnmPreview from './AnmPreview'

const ITEMS: [ReactNode, string, string][] = [
  [<ShieldIcon key="a" className="h-5 w-5" />, 'High risk first', 'Every flagged mother with her reasons, last BP and next visit, at the top.'],
  [<GridIcon key="b" className="h-5 w-5" />, 'Every visit, filterable', 'Date range, high risk only, confirmed or not. Red and amber carry the meaning.'],
  [<PrinterIcon key="c" className="h-5 w-5" />, 'Printable register pages', 'A clean A4 page per beneficiary, ready to file. Clearly marked as sample data.'],
  [<DownloadIcon key="d" className="h-5 w-5" />, 'CSV export', 'The same filters, opened straight in Excel. No transcripts leave the app.'],
]

export default function ForAnm({ onOpen }: { onOpen: () => void }) {
  return (
    <section id="anm" className="scroll-mt-20 bg-ink text-paper">
      <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-[max(5vw,16px)] py-20 md:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          <p className="text-caption font-medium uppercase tracking-[0.08em] text-paper/60">For ANMs</p>
          <h2 className="font-display mt-3 text-section">The ANM sees it the same day.</h2>
          <p className="mt-4 max-w-xl text-lead text-paper/75">
            Supervising nurses get a dashboard on a laptop or tablet: what each ASHA recorded, who is high risk, and the register pages to print.
          </p>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2">
            {ITEMS.map(([icon, title, text]) => (
              <li key={title} className="flex gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-paper/20">{icon}</span>
                <span>
                  <span className="block text-body font-semibold">{title}</span>
                  <span className="mt-1 block text-small text-paper/70">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <Button variant="inverse" size="lg" onClick={onOpen} className="mt-10" iconEnd={<ArrowIcon className="h-5 w-5" />}>
            Open the ANM dashboard
          </Button>
        </div>
        <AnmPreview />
      </div>
    </section>
  )
}
