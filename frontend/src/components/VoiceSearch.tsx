// The People search field with a mic inside it: tap the mic, say a name, and the
// name fills the search (the server then matches it by sound, in any script).
// Tap again to stop early. Uses the browser's speech recognition in her first
// language; where there is none (e.g. Firefox) the mic is hidden and she types.
import { useEffect, useState } from 'react'
import { useT } from '../i18n'
import { speechSupported } from '../voice/speech'
import { recErrorKey, useRecognizer } from '../voice/useRecognizer'
import { CloseIcon, MicIcon } from './icons'

/** "Lakshmi." → "Lakshmi": recognisers add end punctuation that no name has. */
const clean = (s: string) => s.replace(/[.,!?।॥]+/g, ' ').replace(/\s+/g, ' ').trim()

export default function VoiceSearch({ value, onChange, lang }: { value: string; onChange: (q: string) => void; lang: string }) {
  const { t } = useT()
  const rec = useRecognizer()
  const [listening, setListening] = useState(false)
  const [problem, setProblem] = useState<string | null>(null) // i18n key
  const canSpeak = speechSupported()
  const cancel = rec.cancel // stable (useCallback)
  useEffect(() => () => cancel(), [cancel]) // stop listening when leaving the page

  const listen = () => {
    if (listening) return void rec.release() // a second tap stops and keeps what was heard
    setProblem(null)
    setListening(true)
    void rec.once(lang, 6000).then((text) => {
      setListening(false)
      const name = clean(text)
      if (name) onChange(name)
      else setProblem(recErrorKey(rec.lastError()) ?? 'empty')
    })
  }

  return (
    <div className="mt-5">
      <label className="relative block">
        <span className="sr-only">{t('people_search')}</span>
        <input
          type="search"
          value={listening ? clean(rec.interim) : value}
          onChange={(e) => { setProblem(null); onChange(e.target.value) }}
          readOnly={listening}
          placeholder={listening ? t('listening') : t('people_search')}
          data-testid="people-search"
          className={`min-h-14 w-full rounded-full border border-line-strong bg-surface pl-5 text-[17px] text-ink outline-none placeholder:text-mute focus:border-ink focus:shadow-[0_0_0_3px_var(--line)] [&::-webkit-search-cancel-button]:appearance-none ${canSpeak ? 'pr-[104px]' : 'pr-14'}`}
        />
        {/* Our own clear button (the browser's is blue and sits on the mic). */}
        {value && !listening && (
          <button
            type="button"
            onClick={() => { setProblem(null); onChange('') }}
            aria-label={t('people_clear')}
            data-testid="people-search-clear"
            className={`press absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-ink-2 hover:bg-sunk ${canSpeak ? 'right-[52px]' : 'right-1.5'}`}
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
        {canSpeak && (
          <button
            type="button"
            onClick={listen}
            aria-pressed={listening}
            aria-label={listening ? t('listening') : t('people_say')}
            data-testid="people-search-mic"
            className={`press absolute right-1.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full ${listening ? 'bg-ink text-paper motion-safe:animate-pulse' : 'text-ink hover:bg-sunk'}`}
          >
            <MicIcon className="h-5 w-5" />
          </button>
        )}
      </label>
      {problem && (
        <p role="status" className="mt-2 px-5 text-small text-wait" data-testid="people-search-problem">{t(problem)}</p>
      )}
    </div>
  )
}
