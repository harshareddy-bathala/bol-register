// The shared card shape for a person on Today (due, visited, waiting): a round
// mark, the name in her script, relation · village, then tags. Red = high risk,
// amber = overdue or not confirmed; everything else stays ink on paper.
import type { ReactNode } from 'react'
import MorphLink from '../lib/MorphLink'
import { ChevronIcon } from './icons'

export type CardTone = 'risk' | 'wait' | 'plain' | 'done'

const SHELL: Record<CardTone, string> = {
  risk: 'border-risk-line bg-risk-bg',
  wait: 'border-wait-line bg-wait-bg',
  plain: 'border-line bg-surface hover:border-line-strong',
  done: 'border-line bg-surface',
}
const MARK: Record<CardTone, string> = {
  risk: 'bg-risk-fill text-on-risk',
  wait: 'bg-surface text-wait border border-wait-line',
  plain: 'bg-sunk text-ink',
  done: 'bg-ink text-paper',
}

interface Props {
  to?: string
  personId?: number
  tone: CardTone
  icon: ReactNode
  name: string
  also?: string
  meta?: string
  tags?: ReactNode
  testId: string
  highRisk?: boolean
  extra?: ReactNode
  attrs?: Record<string, string>
  actions?: ReactNode // buttons under the card (outside its link)
}

export default function PersonCard({ to, personId, tone, icon, name, also, meta, tags, testId, highRisk, extra, attrs, actions }: Props) {
  const body = (
    <>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${MARK[tone]}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span data-morph className="text-[19px] font-semibold leading-tight text-ink">{name}</span>
          {also && <span className="text-[13px] text-mute">{also}</span>}
        </span>
        {meta && <span className="mt-0.5 block truncate text-[14px] text-ink-2">{meta}</span>}
        {tags && <span className="mt-2 flex flex-wrap gap-1.5">{tags}</span>}
        {extra}
      </span>
    </>
  )
  const cls = `press flex items-start gap-3.5 rounded-[20px] border p-3.5 ${SHELL[tone]}`
  if (!to) {
    return (
      <li className={cls} data-testid={testId} data-high-risk={highRisk} {...attrs}>
        {body}
      </li>
    )
  }
  if (actions) {
    return (
      <li className={`rounded-[20px] border ${SHELL[tone]}`}>
        <MorphLink to={to} morph={personId ? 'person-name' : undefined} className="press flex items-start gap-3.5 p-3.5" data-testid={testId} data-high-risk={highRisk}>
          {body}
          <ChevronIcon className="mt-3 h-5 w-5 shrink-0 text-mute" />
        </MorphLink>
        <div className="-mt-1 flex flex-wrap gap-2 pb-3.5 pl-[72px] pr-3.5">{actions}</div>
      </li>
    )
  }
  return (
    <li>
      <MorphLink to={to} morph={personId ? 'person-name' : undefined} className={cls} data-testid={testId} data-high-risk={highRisk}>
        {body}
        <ChevronIcon className="mt-3 h-5 w-5 shrink-0 text-mute" />
      </MorphLink>
    </li>
  )
}
