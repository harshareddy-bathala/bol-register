import { useState, type FormEvent } from 'react'
import { useT } from '../i18n'

// Visually secondary testing aid: type a transcript instead of speaking.
export default function TypeInstead({ onSubmit, disabled }: { onSubmit: (text: string) => void; disabled: boolean }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    onSubmit(text.trim())
    setText('')
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 min-h-12 text-sm text-slate-600 underline">
        {t('type_instead')}
      </button>
    )
  }
  return (
    <form onSubmit={send} className="mt-3 flex gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={t('type_instead')}
        placeholder={t('type_instead')}
        className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base"
        data-testid="type-input"
      />
      <button type="submit" disabled={disabled} className="min-h-12 rounded-xl bg-slate-700 px-4 font-semibold text-white disabled:opacity-50">
        {t('send')}
      </button>
    </form>
  )
}
