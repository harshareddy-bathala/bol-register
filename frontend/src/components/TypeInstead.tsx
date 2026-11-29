import { useState, type FormEvent } from 'react'
import { tr, useT } from '../i18n'
import { ArrowIcon, KeyboardIcon } from './icons'

// Visually secondary testing aid: type a transcript instead of speaking.
// `lang` (the open card's language) overrides the app language.
export default function TypeInstead({ onSubmit, disabled, lang }: { onSubmit: (text: string) => void; disabled: boolean; lang?: string }) {
  const app = useT()
  const t = (k: string) => (lang ? tr(lang, k) : app.t(k))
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
      <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex min-h-11 items-center gap-2 text-[14px] text-mute underline-offset-4 hover:underline">
        <KeyboardIcon className="h-4 w-4" />
        {t('type_instead')}
      </button>
    )
  }
  return (
    <form onSubmit={send} className="mt-3 flex items-center gap-2 rounded-full border border-line-strong bg-surface p-1 pl-4 focus-within:border-ink focus-within:shadow-[0_0_0_3px_var(--line)]">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={t('type_instead')}
        placeholder={t('type_instead')}
        className="min-h-11 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-mute"
        data-testid="type-input"
      />
      <button type="submit" disabled={disabled} aria-label={t('send')} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-paper disabled:opacity-40">
        <ArrowIcon className="h-5 w-5" />
      </button>
    </form>
  )
}
