// Flow messages. Everything that comes and goes (say it again, errors, mic
// blocked, the switch-language offer) is a toast in the fixed layer above the
// orb (components/Toast.tsx). The one lasting warning, no voice in this browser,
// is a compact chip in a slot that exists from the first paint.
import { LANG_NAMES, retranslate, tr, useT } from '../i18n'
import type { FlowState } from '../voice/flowState'
import { isAppleMobile } from '../voice/speech'
import { AlertIcon, InfoIcon } from './icons'
import { Toast } from './Toast'
import Orb from './motion/Orb'

/** Why voice is off, in her language. iPhone/iPad have no Chrome speech engine, so
 * "use Chrome" would not help there: samples and typing work, voice needs Android. */
export function noSpeechText(lang: string, where: 'today' | 'ask' = 'today'): string {
  const ios = isAppleMobile()
  if (where === 'ask') return tr(lang, ios ? 'no_speech_ask_ios' : 'no_speech_ask')
  return tr(lang, ios ? 'no_speech_ios' : 'no_speech_browser')
}

/**
 * "No voice in this browser" as a compact chip in a slot that is in the page from
 * the first paint (speech support is known at once), so nothing moves later.
 * Tapping it opens the full explanation in the toast layer.
 */
export function NoVoiceChip({ lang, show, open, onToggle }: { lang: string; show: boolean; open: boolean; onToggle: () => void }) {
  return (
    <div className="min-h-11" data-testid="no-voice-slot">
      {show && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="press inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-wait-line bg-wait-bg py-1.5 pl-3 pr-3.5 text-left text-[13.5px] font-medium leading-tight text-wait"
          data-testid="no-speech"
        >
          <AlertIcon className="h-4 w-4 shrink-0" />
          <span className="min-w-0">{tr(lang, 'no_voice_chip')}</span>
          <InfoIcon className="h-4 w-4 shrink-0 opacity-70" />
        </button>
      )}
    </div>
  )
}

/** The chip's full explanation, shown in the toast layer. */
export function NoVoiceToast({ lang, where, onClose }: { lang: string; where: 'today' | 'ask'; onClose: () => void }) {
  return (
    <Toast lang={lang} onDismiss={onClose} testId="no-speech-help">
      {noSpeechText(lang, where)}
    </Toast>
  )
}

/** Flow messages ("say it again", errors, the switch-language offer) for the toast layer. */
export function FlowNotice({ state, onSwitchLang, onDismiss }: { state: FlowState; onSwitchLang: (l: string) => void; onDismiss: () => void }) {
  const t = (k: string, v?: Record<string, string | number>) => tr(state.lang, k, v)
  // The message follows the language she spoke; when the screen is in another
  // one, a small line underneath says the same thing in the screen's language.
  const { lang: uiLang } = useT()
  const gloss = retranslate(state.message, state.lang, uiLang)
  if (state.phase === 'processing' && !state.draft) {
    // A cancel is always in reach: a slow server must never trap her here.
    return (
      <p className="pointer-events-auto mx-auto flex w-fit items-center gap-2 rounded-full border border-line bg-surface py-1 pl-4 pr-1 text-center text-[15px] text-ink-2 shadow-sm">
        {t('processing')}
        <button type="button" onClick={onDismiss} data-testid="processing-cancel"
          className="press min-h-9 rounded-full px-3 text-[14px] text-ink underline-offset-4 hover:underline">
          {t('cancel')}
        </button>
      </p>
    )
  }
  const loose = state.phase === 'retry' || state.phase === 'error' || (state.phase === 'saved' && !state.draft)
  if (!(loose && state.message)) return null
  const error = state.phase === 'error'
  return (
    <Toast
      lang={state.lang}
      tone={error ? 'risk' : 'wait'}
      icon={<Orb state="error" size={30} icon={null} tone={error ? 'risk' : undefined} />}
      onDismiss={onDismiss}
      testId="flow-message"
      action={
        state.suggestLang && (
          <button type="button" onClick={() => onSwitchLang(state.suggestLang!)} className="press min-h-11 rounded-full bg-ink px-4 text-[15px] font-medium text-paper">
            {t('switch_lang', { lang: LANG_NAMES[state.suggestLang] ?? state.suggestLang })}
          </button>
        )
      }
    >
      <p className={`font-semibold ${state.showText ? 'text-2xl' : 'text-[17px]'}`}>{state.message}</p>
      {gloss && gloss !== state.message && (
        <p className="mt-0.5 text-[13px] font-normal opacity-80" lang={uiLang} data-testid="flow-message-gloss">{gloss}</p>
      )}
    </Toast>
  )
}
