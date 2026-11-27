// Flow messages. Warnings (no speech support, mic blocked) sit at the top;
// transient messages ("please say it again", errors) float just above the mic,
// where her eyes and thumb already are.
import { LANG_NAMES, tr } from '../i18n'
import type { FlowState } from '../voice/flowState'

export function FlowWarnings({ lang, speechOk, micBlocked }: { lang: string; speechOk: boolean; micBlocked: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {!speechOk && (
        <p className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3 text-amber-900" data-testid="no-speech">
          {tr('en', 'no_speech_browser')}
        </p>
      )}
      {micBlocked && <p className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3 text-amber-900">{tr(lang, 'mic_blocked')}</p>}
    </div>
  )
}

export function FlowNotice({ state, onSwitchLang, onDismiss }: { state: FlowState; onSwitchLang: (l: string) => void; onDismiss: () => void }) {
  const t = (k: string, v?: Record<string, string | number>) => tr(state.lang, k, v)
  if (state.phase === 'processing' && !state.draft) {
    return <p className="w-full rounded-2xl bg-white p-3 text-center text-slate-700 shadow">{t('processing')}</p>
  }
  const loose = state.phase === 'retry' || state.phase === 'error' || (state.phase === 'saved' && !state.draft)
  if (!(loose && state.message)) return null
  const error = state.phase === 'error'
  return (
    <div
      className={`flex w-full items-start gap-2 rounded-2xl border-2 p-3 shadow-lg ${error ? 'border-red-400 bg-red-50 text-red-900' : 'border-amber-400 bg-amber-50 text-amber-900'}`}
      role="status"
      aria-live="polite"
      data-testid="flow-message"
    >
      <div className="flex-1">
        <p className={`font-semibold ${state.showText ? 'text-2xl' : 'text-lg'}`}>{state.message}</p>
        {state.suggestLang && (
          <button type="button" onClick={() => onSwitchLang(state.suggestLang!)} className="mt-2 min-h-12 rounded-xl bg-amber-600 px-4 font-semibold text-white">
            {t('switch_lang', { lang: LANG_NAMES[state.suggestLang] ?? state.suggestLang })}
          </button>
        )}
      </div>
      <button type="button" onClick={onDismiss} aria-label={t('cancel')} className="min-h-12 min-w-12 text-lg">
        ✕
      </button>
    </div>
  )
}
