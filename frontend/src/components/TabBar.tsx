// Phone navigation: Today · Ask · (the orb, raised) · People · Me. On Today the
// centre holds the real hold-to-talk orb; elsewhere it is a shortcut back to
// Today, where she speaks. Hidden from 1024 px (the header has the links there).
// Below 360 px the labels drop to 10 px so long Tamil/Malayalam words keep a gap.
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useT } from '../i18n'
import MorphLink from '../lib/MorphLink'
import { ChatIcon, HouseIcon, ListIcon, PersonIcon } from './icons'
import Orb from './motion/Orb'

interface Props {
  center?: ReactNode
  onMe: () => void
}

export default function TabBar({ center, onMe }: Props) {
  const { t } = useT()
  const { pathname } = useLocation()
  const tab = (to: string, label: string, icon: ReactNode, testId: string) => {
    const on = to === '/app' ? pathname === '/app' : pathname.startsWith(to)
    return (
      <MorphLink
        to={to}
        aria-current={on ? 'page' : undefined}
        data-testid={testId}
        className={`press flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium max-[359px]:text-[10px] ${on ? 'text-ink' : 'text-mute'}`}
      >
        <span className={`grid h-8 w-12 place-items-center rounded-full ${on ? 'bg-sunk' : ''}`}>{icon}</span>
        {label}
      </MorphLink>
    )
  }
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pb-1.5 pt-1">
        {tab('/app', t('tab_today'), <HouseIcon className="h-5 w-5" />, 'tab-today')}
        {tab('/app/ask', t('ask_title'), <ChatIcon className="h-5 w-5" />, 'tab-ask')}
        {center ?? (
          <MorphLink to="/app" aria-label={t('hold_to_speak')} className="-mt-10 flex flex-col items-center">
            <span className="grid h-[84px] w-[84px] place-items-center">
              <Orb state="rest" size={76} vtName="orb" />
            </span>
            <span className="mt-0.5 text-[10.5px] font-semibold text-ink max-[359px]:text-[10px]">{t('tab_today')}</span>
          </MorphLink>
        )}
        {tab('/app/people', t('tab_people'), <ListIcon className="h-5 w-5" />, 'tab-people')}
        <button
          type="button"
          onClick={onMe}
          data-testid="tab-me"
          className="press flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium max-[359px]:text-[10px] text-mute"
        >
          <span className="grid h-8 w-12 place-items-center rounded-full"><PersonIcon className="h-5 w-5" /></span>
          {t('tab_me')}
        </button>
      </div>
    </nav>
  )
}
