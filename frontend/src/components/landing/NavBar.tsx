// Landing navigation: section links on desktop; on a phone a menu button opens
// a sheet with the same links and both doors into the product.
import { useState } from 'react'
import { ArrowIcon, CloseIcon, MenuIcon } from '../icons'
import Button from '../ui/Button'
import Sheet from '../ui/Sheet'

export const NAV = [
  ['#problem', 'Problem'],
  ['#how', 'How it works'],
  ['#recovery', 'When it goes wrong'],
  ['#anm', 'For ANMs'],
  ['#languages', 'Languages'],
  ['#privacy', 'Privacy'],
]

/** hideAppOnPhone: the sticky bottom bar already offers "Try a visit" (phones).
 * away: the footer has risen over the page (it carries every link), so the bar slides up out of view. */
export default function NavBar({ onApp, onAnm, hideAppOnPhone = false, away = false }: { onApp: () => void; onAnm: () => void; hideAppOnPhone?: boolean; away?: boolean }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  // The sheet sits outside the header: the header's backdrop blur would make it
  // the containing block for the sheet's fixed position.
  return (
    <>
    <header
      className={`sticky top-0 z-30 border-b border-line bg-paper transition-transform duration-500 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${away ? '-translate-y-full' : ''}`}
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      inert={away}
    >
      <nav className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-[max(5vw,16px)] py-2.5" aria-label="Main">
        <a href="/" className="font-display inline-flex min-h-11 items-center whitespace-nowrap text-[24px] leading-none">Bol-Register</a>
        <ul className="hidden items-center gap-6 text-small text-ink-2 lg:flex">
          {NAV.map(([href, label]) => (
            <li key={href}>
              <a href={href} className="inline-flex min-h-11 items-center hover:text-ink">{label}</a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" onClick={onAnm} className="max-sm:hidden" data-testid="nav-anm">
            See the ANM dashboard
          </Button>
          <Button onClick={onApp} data-testid="nav-app" className={`transition-opacity ${hideAppOnPhone ? 'max-sm:pointer-events-none max-sm:invisible max-sm:opacity-0' : ''}`}>
            <span>Try a visit<span className="max-sm:hidden"> — 30 s</span></span>
          </Button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Menu"
            aria-expanded={open}
            className="press grid h-12 w-12 place-items-center rounded-full text-ink hover:bg-sunk lg:hidden"
          >
            <MenuIcon className="h-6 w-6" />
          </button>
        </div>
      </nav>
    </header>

      <Sheet open={open} onClose={close} label="Menu">
        <div className="flex items-center justify-between px-5 pt-3">
          <span className="font-display text-[24px]">Bol-Register</span>
          <button type="button" onClick={close} aria-label="Close" className="press grid h-12 w-12 place-items-center rounded-full hover:bg-sunk">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <ul className="px-3 pb-2 pt-1">
          {NAV.map(([href, label]) => (
            <li key={href}>
              <a href={href} onClick={close} className="flex min-h-14 items-center justify-between rounded-2xl px-3 text-[19px] text-ink hover:bg-sunk">
                {label} <ArrowIcon className="h-5 w-5 text-mute" />
              </a>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 border-t border-line p-5">
          <Button size="lg" onClick={() => { close(); onApp() }}>Try a visit — 30 s</Button>
          <Button size="lg" variant="secondary" onClick={() => { close(); onAnm() }}>See the ANM dashboard</Button>
          <p className="text-center text-caption text-mute">No sign-up · a one-second check first</p>
        </div>
      </Sheet>
    </>
  )
}
