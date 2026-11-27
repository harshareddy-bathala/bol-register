// Serif section heading with an optional kicker above and a lead paragraph below.
import type { ReactNode } from 'react'

interface Props {
  title: ReactNode
  kicker?: ReactNode
  lead?: ReactNode
  id?: string
  /** 'section' for landing-size headings, 'headline' inside the apps. */
  size?: 'section' | 'headline' | 'title'
  className?: string
}

const SIZES = { section: 'text-section', headline: 'text-headline', title: 'text-title' }

export default function SectionTitle({ title, kicker, lead, id, size = 'section', className = '' }: Props) {
  return (
    <div className={`max-w-2xl ${className}`}>
      {kicker && <p className="text-caption font-medium uppercase tracking-[0.08em] text-mute">{kicker}</p>}
      <h2 id={id} className={`font-display text-balance ${SIZES[size]} ${kicker ? 'mt-3' : ''}`}>
        {title}
      </h2>
      {lead && <p className="mt-4 text-lead text-ink-2">{lead}</p>}
    </div>
  )
}
