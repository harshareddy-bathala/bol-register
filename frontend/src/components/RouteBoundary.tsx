// A screen that cannot load its code (offline, before it was ever cached) or
// that crashes shows a calm message in her language, with Today and Reload,
// instead of a blank page. The tab bar stays on the ASHA app's screens.
import { Component, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useT } from '../i18n'
import AppNav from './AppNav'
import { CloudOffIcon } from './icons'
import MorphLink from '../lib/MorphLink'

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function Fallback({ app }: { app: boolean }) {
  const { t, lang } = useT()
  return (
    <div className="min-h-dvh bg-paper pb-40" lang={lang} data-testid="screen-offline">
      <main className="mx-auto flex max-w-md flex-col items-center px-6 pt-24 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-sunk text-ink">
          <CloudOffIcon className="h-8 w-8" />
        </span>
        <h1 className="font-display mt-5 text-[30px] leading-tight text-ink">{t('screen_offline_title')}</h1>
        <p className="mt-2 text-[16px] text-ink-2">{t('screen_offline_text')}</p>
        <div className="mt-6 flex gap-2.5">
          {app && (
            <MorphLink to="/app" className="press inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-medium text-paper">
              {t('tab_today')}
            </MorphLink>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="press min-h-12 rounded-full border border-line-strong px-6 font-medium text-ink"
            data-testid="screen-reload"
          >
            {t('reload')}
          </button>
        </div>
      </main>
      {app && <AppNav />}
    </div>
  )
}

/** Resets on every route change, so Today (already loaded) still opens after a failure. */
export default function RouteBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <Boundary key={pathname} fallback={<Fallback app={!pathname.startsWith('/anm')} />}>
      {children}
    </Boundary>
  )
}
