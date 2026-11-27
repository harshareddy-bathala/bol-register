// The outcome of a failure scene: nothing saved, the namesake cards, a new
// person, an amber waiting card, a corrected BP or the red high-risk card.
// Telugu UI strings come from the app's own i18n.
import type { ReactNode } from 'react'
import { tr } from '../../i18n'
import { plain } from '../format'
import { AlertIcon, CheckIcon, CloseIcon, HeartIcon, PersonIcon, WifiOffIcon } from '../icons'
import type { Result } from './scenarioData'

const t = (k: string, v?: Record<string, string | number>) => tr('te', k, v)

export default function Outcome({ r }: { r: Result }) {
  const box = (tone: string, children: ReactNode) => <div className={`rounded-[16px] border p-3 text-[12.5px] ${tone}`}>{children}</div>
  switch (r) {
    case 'nothing':
    case 'nothing_lang':
      return (
        <div className="flex flex-col gap-2">
          {box('border-dashed border-line-strong text-mute', <span className="flex items-center gap-2"><CloseIcon className="h-4 w-4" /> Nothing saved</span>)}
          {r === 'nothing_lang' && (
            <span className="self-start rounded-full border border-line-strong px-3 py-1.5 text-[12px] font-medium">{t('switch_lang', { lang: 'हिंदी' })}</span>
          )}
        </div>
      )
    case 'namesakes':
      return (
        <div className="flex flex-col gap-1.5">
          <Person name="లక్ష్మి" sub="రమేష్ భార్య · Rapthadu" />
          <Person name="లక్ష్మి" sub="సురేష్ భార్య · Gonipeta" />
        </div>
      )
    case 'new_person':
      return box(
        'border-line bg-surface',
        <span className="flex items-center gap-2">
          <PersonIcon className="h-4 w-4" /> <b>సుజాత</b>
          <span className="ml-auto rounded-full bg-ink px-2 py-0.5 text-[10.5px] text-paper">{t('new_badge')}</span>
        </span>,
      )
    case 'waiting':
      return box(
        'border-wait-line bg-wait-bg text-wait',
        <span className="flex items-center gap-2">
          <WifiOffIcon className="h-4 w-4" /> <b>లక్ష్మి</b> · {t('pending_waiting')}
        </span>,
      )
    case 'corrected':
      return box(
        'border-risk-line bg-risk-bg',
        <span className="flex items-center gap-2 text-risk">
          <HeartIcon className="h-4 w-4" /> {t('field.bp')} <s className="text-mute">130/90</s> <b className="nums">140/90</b>
        </span>,
      )
    case 'risk':
      return box(
        'border-risk-line bg-risk-bg text-risk',
        <span className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2 font-semibold"><AlertIcon className="h-4 w-4" /> లక్ష్మి · BP 140/90</span>
          <span className="flex gap-1.5">
            <span className="rounded-full bg-risk-fill px-2 py-0.5 text-[10.5px] text-on-risk">{t('risk.bp_high')}</span>
            <span className="rounded-full border border-risk-line px-2 py-0.5 text-[10.5px]">{t('risk.swelling')}</span>
            <span className="ml-auto flex items-center gap-1 text-[10.5px] font-semibold"><CheckIcon className="h-3 w-3" />{plain(t('tell_anm'))}</span>
          </span>
        </span>,
      )
  }
}

function Person({ name, sub }: { name: string; sub: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[16px] border border-line bg-surface px-3 py-2.5">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-sunk"><PersonIcon className="h-3.5 w-3.5" /></span>
      <span>
        <span className="block text-[13px] font-semibold">{name}</span>
        <span className="block text-[11px] text-mute">{sub}</span>
      </span>
    </div>
  )
}
