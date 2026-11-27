// Small status tag. Tone carries meaning: risk = red, wait = amber, else ink.
import type { ReactNode } from 'react'

const TONES = {
  risk: 'bg-risk-fill text-on-risk',
  'risk-soft': 'bg-surface/70 text-risk border border-risk-line',
  wait: 'bg-surface/70 text-wait border border-wait-line',
  plain: 'bg-sunk text-ink-2',
  ink: 'bg-ink text-paper',
} as const

export default function Tag({ tone = 'plain', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[12.5px] font-medium leading-tight ${TONES[tone]}`}>
      {children}
    </span>
  )
}
