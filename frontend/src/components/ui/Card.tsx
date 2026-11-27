// A surface on the paper: hairline edge, large radius. Tone carries meaning only:
// risk = red (high risk), wait = amber (waiting / not confirmed).
import type { HTMLAttributes } from 'react'

const TONES = {
  plain: 'border-line bg-surface',
  risk: 'border-risk-line bg-risk-bg',
  wait: 'border-wait-line bg-wait-bg',
  sunk: 'border-transparent bg-sunk',
} as const

interface Props extends HTMLAttributes<HTMLDivElement> {
  tone?: keyof typeof TONES
  pad?: boolean
}

export default function Card({ tone = 'plain', pad = true, className = '', ...rest }: Props) {
  return <div className={`rounded-[var(--radius-card)] border ${TONES[tone]} ${pad ? 'p-5' : ''} ${className}`} {...rest} />
}
