// ANM dashboard navigation: a sidebar on desktop (sections, the ASHA app, the
// mode chip, demo reset, theme), a sticky top bar with section chips on smaller screens.
import type { ReactNode } from 'react'
import MorphLink from '../../lib/MorphLink'
import { useMedia } from '../../lib/useMedia'
import { useProviders } from '../../voice/providers'
import { AlertIcon, ArrowIcon, CalendarIcon, GridIcon, HouseIcon, ListIcon, ResetIcon } from '../icons'
import StatusChip from '../StatusChip'
import ThemeToggle from '../ThemeToggle'
import PairPhone from './PairPhone'

const NAV: [string, string, ReactNode][] = [
  ['#overview', 'Overview', <GridIcon key="o" className="h-[18px] w-[18px]" />],
  ['#high-risk', 'High risk', <AlertIcon key="h" className="h-[18px] w-[18px]" />],
  ['#due', 'Due visits', <CalendarIcon key="d" className="h-[18px] w-[18px]" />],
  ['#visits', 'Visits', <ListIcon key="v" className="h-[18px] w-[18px]" />],
  ['#villages', 'Villages & ASHAs', <HouseIcon key="g" className="h-[18px] w-[18px]" />],
]

export default function AnmNav({ onReset }: { onReset: () => void }) {
  const desktop = useMedia('(min-width: 1024px)')
  const sandbox = !!useProviders()?.sandbox
  const tools = (
    <div className="flex flex-wrap items-center gap-2">
      {sandbox && <PairPhone />}
      <button type="button" onClick={onReset} data-testid="demo-reset" className="press inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-line-strong px-4 text-[13.5px] text-ink-2 hover:border-ink hover:text-ink">
        <ResetIcon className="h-4 w-4" /> {sandbox ? 'Reset my sample data' : 'Reset demo data'}
      </button>
      <ThemeToggle />
    </div>
  )

  if (desktop) {
    return (
      <aside className="border-r border-line">
        <div className="sticky top-0 flex h-dvh flex-col px-5 py-6">
          <MorphLink to="/" className="font-display text-[26px] leading-none relative before:absolute before:-inset-y-3 before:-inset-x-1 before:content-['']">Bol-Register</MorphLink>
          <p className="mt-1.5 text-[13px] text-mute">ANM dashboard</p>
          <nav className="mt-8 flex flex-col gap-1" aria-label="Dashboard">
            {NAV.map(([href, label, icon]) => (
              <a key={href} href={href} className="flex min-h-11 items-center gap-3 rounded-full px-3.5 text-[14.5px] text-ink-2 hover:bg-sunk hover:text-ink">
                {icon} {label}
              </a>
            ))}
            <MorphLink to="/app" className="mt-3 flex min-h-11 items-center gap-3 rounded-full border border-line px-3.5 text-[14.5px] text-ink hover:border-ink">
              <ArrowIcon className="h-[18px] w-[18px]" /> Open the ASHA app
            </MorphLink>
          </nav>
          <div className="mt-auto flex flex-col items-start gap-3">
            <StatusChip lang="en" />
            {tools}
            <p className="text-[12px] leading-relaxed text-mute">Sample data — prototype. Fake people only; not an official register.</p>
          </div>
        </div>
      </aside>
    )
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper">
      <div className="flex items-center justify-between gap-3 px-[max(4vw,16px)] py-3">
        <div>
          <MorphLink to="/" className="font-display block w-fit text-[22px] leading-none relative before:absolute before:-inset-y-3 before:-inset-x-1 before:content-['']">Bol-Register</MorphLink>
          <p className="mt-1 text-[12.5px] text-mute">ANM dashboard</p>
        </div>
        <MorphLink to="/app" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong px-4 text-[13.5px] font-medium">
          ASHA app
        </MorphLink>
      </div>
      <nav className="flex items-center gap-1.5 overflow-x-auto px-[max(4vw,16px)] pb-3" aria-label="Dashboard">
        {NAV.map(([href, label]) => (
          <a key={href} href={href} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-surface px-3.5 text-[13.5px] text-ink-2">
            {label}
          </a>
        ))}
        <span className="shrink-0 pl-1">{tools}</span>
      </nav>
    </header>
  )
}
