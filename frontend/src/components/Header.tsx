// Slim app header: serif wordmark (or a back button), who is using it, and the
// provider chip. From 1024 px it also carries the app's links and "Me", which
// the phone tab bar holds below that width.
import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useT } from '../i18n'
import MorphLink from '../lib/MorphLink'
import { BackIcon, PersonIcon } from './icons'
import MeSheet from './MeSheet'
import StatusChip from './StatusChip'

interface Props {
  subtitle?: string
  back?: { to: string; label: string }
  right?: ReactNode
}

export default function Header({ subtitle, back, right }: Props) {
  const { t } = useT()
  const { pathname } = useLocation()
  const [me, setMe] = useState(false)
  const links: [string, string][] = [
    ['/app', t('tab_today')],
    ['/app/ask', t('ask_title')],
    ['/app/people', t('tab_people')],
  ]
  // The sheet sits outside the header: its backdrop blur would trap position: fixed.
  return (
    <>
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur-md" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <div className="mx-auto flex max-w-md flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3 lg:max-w-6xl lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          {back && (
            <MorphLink to={back.to} aria-label={back.label} className="press -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-sunk">
              <BackIcon className="h-5 w-5" />
            </MorphLink>
          )}
          <div className="min-w-0">
            <MorphLink to="/app" className="font-display block w-fit text-[22px] leading-none text-ink relative before:absolute before:-inset-y-3 before:-inset-x-1 before:content-['']">
              Bol-Register
            </MorphLink>
            {subtitle && <p className="mt-1 truncate text-micro text-mute">{subtitle}</p>}
          </div>
        </div>
        <nav aria-label={t('aria.app_nav')} className="hidden items-center gap-1 lg:flex">
          {links.map(([to, label]) => {
            const on = to === '/app' ? pathname === '/app' : pathname.startsWith(to)
            return (
              <MorphLink
                key={to}
                to={to}
                aria-current={on ? 'page' : undefined}
                className={`press inline-flex min-h-11 items-center rounded-full px-4 text-small font-medium ${on ? 'bg-sunk text-ink' : 'text-ink-2 hover:text-ink'}`}
              >
                {label}
              </MorphLink>
            )
          })}
        </nav>
        {/* On a phone the chip always has its own row: its text arrives after the first
            paint, and a row that wrapped only then would push the whole screen down. */}
        <div className="flex min-w-0 max-w-full items-center gap-2 max-lg:basis-full">
          {right}
          <StatusChip />
          <button
            type="button"
            onClick={() => setMe(true)}
            aria-label={t('tab_me')}
            className="press hidden h-11 w-11 place-items-center rounded-full border border-line-strong text-ink hover:border-ink lg:grid"
          >
            <PersonIcon className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
    <MeSheet open={me} onClose={() => setMe(false)} />
    </>
  )
}
