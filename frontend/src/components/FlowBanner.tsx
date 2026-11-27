// Flow messages. Warnings (no speech support, mic blocked) sit at the top;
// transient messages ("please say it again", errors) float just above the orb,
// where her eyes and thumb already are.
import { Rise } from 'cube-motion/react'
import { LANG_NAMES, tr } from '../i18n'
import type { FlowState } from '../voice/flowState'
import { isAppleMobile } from '../voice/speech'
import { AlertIcon, CloseIcon } from './icons'
import Orb from './motion/Orb'

/** Why voice is off, in her language. iPhone/iPad have no Chrome speech engine, so
 * "use Chrome" would not help there: samples and typing work, voice needs Android. */
export function noSpeechText(lang: string, where: 'today' | 'ask' = 'today'): string {
  const ios = isAppleMobile()
  if (where === 'ask') return tr(lang, ios ? 'no_speech_ask_ios' : 'no_speech_ask')
  return tr(lang, ios ? 'no_speech_ios' : 'no_speech_browser')
}

export function FlowWarnings({ lang, speechOk, micBlocked, where = 'today' }: {
  lang: string; speechOk: boolean; micBlocked: boolean; where?: 'today' | 'ask'
}) {
  if (speechOk && !micBlocked) return null
  return (
    <div className="flex flex-col gap-2">
      {!speechOk && (
        <p className="flex gap-2.5 rounded-2xl border border-wait-line bg-wait-bg p-3.5 text-[15px] text-wait" data-testid="no-speech">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
          {noSpeechText(lang, where)}
        </p>
      )}
      {micBlocked && (
        <p className="flex gap-2.5 rounded-2xl border border-wait-line bg-wait-bg p-3.5 text-[15px] text-wait">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
          {tr(lang, 'mic_blocked')}
        </p>
      )}
    </div>
  )
}

export function FlowNotice({ state, onSwitchLang, onDismiss }: { state: FlowState; onSwitchLang: (l: string) => void; onDismiss: () => void }) {
  const t = (k: string, v?: Record<string, string | number>) => tr(state.lang, k, v)
  if (state.phase === 'processing' && !state.draft) {
    return <p className="mx-auto w-fit rounded-full border border-line bg-surface px-4 py-2 text-center text-[15px] text-ink-2">{t('processing')}</p>
  }
  const loose = state.phase === 'retry' || state.phase === 'error' || (state.phase === 'saved' && !state.draft)
  if (!(loose && state.message)) return null
  const error = state.phase === 'error'
  return (
    <Rise
      className={`flex w-full items-start gap-3 rounded-3xl border p-3.5 pl-3.5 shadow-lg ${error ? 'border-risk-line bg-risk-bg text-risk' : 'border-wait-line bg-wait-bg text-wait'}`}
      role="status"
      aria-live="polite"
      data-testid="flow-message"
    >
      <Orb state="error" size={34} icon={null} tone={error ? 'risk' : undefined} className="mt-0.5" />
      <div className="flex-1">
        <p className={`font-semibold leading-snug ${state.showText ? 'text-2xl' : 'text-[17px]'}`}>{state.message}</p>
        {state.suggestLang && (
          <button type="button" onClick={() => onSwitchLang(state.suggestLang!)} className="press mt-2.5 min-h-11 rounded-full bg-ink px-4 text-[15px] font-medium text-paper">
            {t('switch_lang', { lang: LANG_NAMES[state.suggestLang] ?? state.suggestLang })}
          </button>
        )}
      </div>
      <button type="button" onClick={onDismiss} aria-label={t('cancel')} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full">
        <CloseIcon className="h-5 w-5" />
      </button>
    </Rise>
  )
}
