// Who must be seen: overdue, today, tomorrow, side by side, high risk first.
// A name opens the quick look.
import type { AnmSummary, DueBoardItem } from '../../api/types'
import { AlertIcon } from '../icons'
import { en } from './labels'

const COLS: [keyof AnmSummary['due'], string, string][] = [
  ['overdue', 'Overdue', 'border-wait-line'],
  ['today', 'Today', 'border-ink'],
  ['tomorrow', 'Tomorrow', 'border-line-strong'],
]

export default function DueBoard({ due, onOpen }: { due: AnmSummary['due']; onOpen: (id: number) => void }) {
  return (
    <section id="due" aria-labelledby="due-title" className="scroll-mt-24">
      <h2 id="due-title" className="font-display text-[30px] leading-none">Due visits</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-3" data-testid="due-board">
        {COLS.map(([key, title, edge]) => (
          <div key={key} className={`rounded-[24px] border border-line bg-surface p-4`}>
            <p className={`flex items-baseline justify-between border-b-2 pb-2.5 text-small font-semibold ${edge}`}>
              <span className={key === 'overdue' ? 'text-wait' : 'text-ink'}>{title}</span>
              <span className="nums text-mute">{due[key].length}</span>
            </p>
            {due[key].length === 0 ? (
              <p className="py-4 text-small text-mute">No one.</p>
            ) : (
              <ul className="mt-1 divide-y divide-line">
                {due[key].map((d) => <Item key={`${d.beneficiary_id}-${d.due_date}`} d={d} onOpen={onOpen} />)}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function Item({ d, onOpen }: { d: DueBoardItem; onOpen: (id: number) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(d.beneficiary_id)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:opacity-80">
        {d.high_risk ? (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-risk-fill text-on-risk" title="High risk"><AlertIcon className="h-3.5 w-3.5" /></span>
        ) : (
          <span className="h-7 w-7 shrink-0 rounded-full border border-line" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-small font-semibold text-ink">
            {d.name_latin} {d.name_native !== d.name_latin && <span className="font-normal text-mute">{d.name_native}</span>}
          </span>
          <span className="block truncate text-micro text-mute">{[d.village, en(`kind.${d.kind}`)].join(' · ')}</span>
        </span>
        {d.high_risk && <span className="sr-only">High risk</span>}
      </button>
    </li>
  )
}
