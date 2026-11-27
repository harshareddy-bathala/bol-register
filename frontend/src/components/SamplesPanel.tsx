// "Try a sample": for judges without a microphone or without Chrome. Tapping one
// runs the exact flow a spoken visit would. A sheet on a phone, a list on desktop.
import { LANG_NAMES, useT } from '../i18n'
import { samplesFor, type Sample } from '../samples'
import { CloseIcon } from './icons'
import Sheet from './ui/Sheet'

interface ListProps {
  onPick: (s: Sample) => void
  disabled: boolean
  languages: string[] // her languages: their samples come first
}

export function SamplesList({ onPick, disabled, languages }: ListProps) {
  const { t } = useT()
  return (
    <ul className="flex flex-col divide-y divide-line">
      {samplesFor(languages).map((s) => (
        <li key={s.id}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(s)}
            data-testid={`sample-${s.id}`}
            className="press w-full py-3 text-left disabled:opacity-50"
          >
            <span className="flex items-center gap-2 text-[12.5px] font-medium text-mute">
              <span className="rounded-full border border-line px-2 py-0.5 text-ink-2">{LANG_NAMES[s.lang]}</span>
              {!s.langOnly && t(`sample.${s.id}`)}
            </span>
            <span className="mt-1.5 block text-[15px] leading-snug text-ink" lang={s.lang}>
              {s.text}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export default function SamplesSheet({ open, onClose, onPick, disabled, languages }: ListProps & { open: boolean; onClose: () => void }) {
  const { t } = useT()
  return (
    <Sheet open={open} onClose={onClose} label={t('try_sample')} testId="samples-sheet">
      <div className="flex items-center justify-between px-5 pb-1 pt-4">
        <h2 className="font-display text-[24px] text-ink">{t('try_sample')}</h2>
        <button type="button" onClick={onClose} aria-label={t('close')} className="press grid h-11 w-11 place-items-center rounded-full hover:bg-sunk">
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        <SamplesList
          disabled={disabled}
          languages={languages}
          onPick={(s) => {
            onClose()
            onPick(s)
          }}
        />
      </div>
    </Sheet>
  )
}
