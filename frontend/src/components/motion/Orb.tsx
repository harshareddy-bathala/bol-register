// The breathing orb: the one living element in a monochrome UI. It breathes at
// rest, follows the mic level while listening, shimmers while thinking and
// ripples while the app speaks. Pure CSS (index.css), so it stays smooth on
// low-cost phones; only transform and opacity animate.
import type { CSSProperties, ReactNode } from 'react'
import { CheckIcon, MicIcon } from '../icons'

export type OrbState = 'rest' | 'listening' | 'thinking' | 'speaking' | 'saved' | 'error' | 'disabled'

interface Props {
  state: OrbState
  size?: number
  level?: number // 0..1 mic level while listening
  tone?: 'risk'
  icon?: ReactNode | null // default: mic, or a check once saved
  className?: string
  /** A shared name for route morphs (View Transitions), e.g. "orb". */
  vtName?: string
  /** Draw the state without any motion. */
  still?: boolean
}

export default function Orb({ state, size = 96, level = 0, tone, icon, className = '', vtName, still }: Props) {
  const style = {
    '--size': `${size}px`,
    '--lv': state === 'listening' ? Math.min(1, Math.max(0, level)).toFixed(3) : 0,
    ...(vtName ? { viewTransitionName: vtName } : {}),
  } as CSSProperties
  const glyph = icon === undefined ? state === 'saved' ? <CheckIcon className="orb-icon" /> : <MicIcon className="orb-icon" /> : icon
  return (
    <span className={`orb ${className}`} data-state={state} data-tone={tone} data-still={still || undefined} style={style} aria-hidden>
      <span className="orb-halo" />
      <span className="orb-halo" />
      <span className="orb-core">
        <span className="orb-sheen" />
        {glyph}
      </span>
    </span>
  )
}
