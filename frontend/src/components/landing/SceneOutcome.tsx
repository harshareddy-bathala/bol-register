// The outcome of a failure scene: nothing saved, the namesake cards, a new
// person, an amber waiting card, a corrected BP or the red high-risk card.
// UI strings come from the app's own i18n, in the scene's language.
import type { ReactNode } from 'react'
import { tr } from '../../i18n'
import { plain } from '../format'
import { AlertIcon, CheckIcon, CloseIcon, HeartIcon, PersonIcon, WifiOffIcon } from '../icons'
import type { Result, SceneLang } from './scenarioData'

// Names in each script (fake people from the seed).
const N: Record<SceneLang, { lakshmi: string; ramesh: string; suresh: string; sujatha: string; other: string }> = {
  te: { lakshmi: 'లక్ష్మి', ramesh: 'రమేష్', suresh: 'సురేష్', sujatha: 'సుజాత', other: 'हिंदी' },
  hi: { lakshmi: 'लक्ष्मी', ramesh: 'रमेश', suresh: 'सुरेश', sujatha: 'सुजाता', other: 'English' },
  ta: { lakshmi: 'லக்ஷ்மி', ramesh: 'ரமேஷ்', suresh: 'சுரேஷ்', sujatha: 'சுஜாதா', other: 'English' },
}

export default function Outcome({ r, lang = 'te' }: { r: Result; lang?: SceneLang }) {
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)
  const n = N[lang]
  const box = (tone: string, children: ReactNode) => <div className={`rounded-[16px] border p-3 text-[12.5px] ${tone}`}>{children}</div>
  switch (r) {
    case 'nothing':
    case 'nothing_lang':
      return (
        <div className="flex flex-col gap-2">
          {box('border-dashed border-line-strong text-mute', <span className="flex items-center gap-2"><CloseIcon className="h-4 w-4" /> Nothing saved</span>)}
          {r === 'nothing_lang' && (
            <span className="self-start rounded-full border border-line-strong px-3 py-1.5 text-[12px] font-medium">{t('switch_lang', { lang: n.other })}</span>
          )}
        </div>
      )
    case 'namesakes':
      return (
        <div className="flex flex-col gap-1.5">
          <Person name={n.lakshmi} sub={`${t('relation.wife_of', { name: n.ramesh })} · Rapthadu`} />
          <Person name={n.lakshmi} sub={`${t('relation.wife_of', { name: n.suresh })} · Gonipeta`} />
        </div>
      )
    case 'new_person':
      return box(
        'border-line bg-surface',
        <span className="flex items-center gap-2">
          <PersonIcon className="h-4 w-4" /> <b>{n.sujatha}</b>
          <span className="ml-auto rounded-full bg-ink px-2 py-0.5 text-[10.5px] text-paper">{t('new_badge')}</span>
        </span>,
      )
    case 'waiting':
      return box(
        'border-wait-line bg-wait-bg text-wait',
        <span className="flex items-center gap-2">
          <WifiOffIcon className="h-4 w-4" /> <b>{n.lakshmi}</b> · {t('pending_waiting')}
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
          <span className="flex items-center gap-2 font-semibold"><AlertIcon className="h-4 w-4" /> {n.lakshmi} · BP 140/90</span>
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
