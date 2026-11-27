import { useState } from 'react'
import { LANG_NAMES, useT } from '../i18n'
import { SAMPLES, type Sample } from '../samples'

// "Try a sample": for judges without a microphone or without Chrome.
export default function SamplesPanel({ onPick, disabled }: { onPick: (s: Sample) => void; disabled: boolean }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  return (
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center justify-between text-left text-base font-semibold text-teal-800"
      >
        <span>▶ {t('try_sample')}</span>
        <span className="text-sm text-slate-600">{SAMPLES.length}</span>
      </button>
      {open && (
        <ul className="mt-2 flex flex-col gap-2">
          {SAMPLES.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPick(s)}
                data-testid={`sample-${s.id}`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left hover:border-teal-500 disabled:opacity-50"
              >
                <span className="block text-xs font-medium text-slate-600">
                  {LANG_NAMES[s.lang]} · {s.label}
                </span>
                <span className="mt-1 block text-sm text-slate-900">{s.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
