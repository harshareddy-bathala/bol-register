// Nothing to show: a hairline figure, one calm sentence, an optional action.
import type { ReactNode } from 'react'
import Figure, { type FigureName } from '../illustrations/Figure'

interface Props {
  figure?: FigureName
  title: ReactNode
  text?: ReactNode
  action?: ReactNode
}

export default function EmptyState({ figure = 'basket', title, text, action }: Props) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-line bg-surface px-6 pb-7 pt-2 text-center">
      <Figure name={figure} label={typeof title === 'string' ? title : ''} className="max-w-[240px]" />
      <p className="text-body font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-xs text-small text-ink-2">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
