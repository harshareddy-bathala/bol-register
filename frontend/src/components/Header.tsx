// Slim app header: serif wordmark, who is using it, and the provider chip.
import type { ReactNode } from 'react'
import MorphLink from '../lib/MorphLink'
import { BackIcon } from './icons'
import StatusChip from './StatusChip'

interface Props {
  subtitle?: string
  back?: { to: string; label: string }
  right?: ReactNode
}

export default function Header({ subtitle, back, right }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <div className="mx-auto flex max-w-md flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3 lg:max-w-6xl lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          {back && (
            <MorphLink
              to={back.to}
              aria-label={back.label}
              className="press -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-sunk"
            >
              <BackIcon className="h-5 w-5" />
            </MorphLink>
          )}
          <div className="min-w-0">
            <MorphLink to="/app" className="font-display block text-[22px] leading-none text-ink">
              Bol-Register
            </MorphLink>
            {subtitle && <p className="mt-1 truncate text-[12.5px] text-mute">{subtitle}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {right}
          <StatusChip />
        </div>
      </div>
    </header>
  )
}
