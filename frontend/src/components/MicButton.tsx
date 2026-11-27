import { useT } from '../i18n'
import { MicIcon } from './icons'

// The big hold-to-talk button (≥ 88 px). M0 renders it disabled;
// M2 wires it to the voice state machine in src/voice/.
export default function MicButton() {
  const { t } = useT()
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-slate-100 via-slate-100 to-transparent pb-5 pt-8">
      <div className="mx-auto flex max-w-md flex-col items-center gap-2">
        <button
          type="button"
          disabled
          aria-label={t('hold_to_speak')}
          className="flex h-24 w-24 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg ring-8 ring-teal-700/15 disabled:opacity-60"
        >
          <MicIcon className="h-12 w-12" />
        </button>
        <span className="text-base font-semibold text-slate-800">{t('hold_to_speak')}</span>
        <span className="text-xs text-slate-500">{t('voice_soon')}</span>
      </div>
    </div>
  )
}
