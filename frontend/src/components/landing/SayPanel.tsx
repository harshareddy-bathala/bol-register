// "Say your own visit" controls for the hero. SayButton sits in the control row
// under the phone: talk (Chrome/Edge, tap or hold) or, without speech
// recognition, open a one-line text box. SayPanel shows only what the current
// step needs: the listening hint, the text box, or the result's short stack.
import type { FormEvent } from 'react'
import { ArrowIcon, KeyboardIcon, MicIcon } from '../icons'
import { LANG_ENGLISH, type DemoLang } from './demoScript'
import type { useSayYourself } from './useSayYourself'

type Say = ReturnType<typeof useSayYourself>

const PILL = 'press inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 text-caption font-semibold'
const LINK = 'min-h-10 text-caption font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline'

export function SayButton({ say, label = 'Say your own' }: { say: Say; label?: string }) {
  if (!say.voice) {
    return (
      <button type="button" onClick={() => say.type()} className={`${PILL} bg-ink text-paper`} data-testid="say-type">
        <KeyboardIcon className="h-4 w-4" /> {label}
      </button>
    )
  }
  const on = say.phase === 'listening'
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault()
        if (on) return say.release()
        say.press()
      }}
      onPointerUp={say.release}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && (e.preventDefault(), say.press())}
      className={`${PILL} touch-none select-none ${on ? 'border border-ink bg-surface text-ink' : 'bg-ink text-paper'}`}
      data-testid="say-talk"
    >
      <MicIcon className="h-4 w-4" /> {on ? 'Tap to stop' : label}
    </button>
  )
}

export default function SayPanel({ say, lang, noVoice }: { say: Say; lang: DemoLang; noVoice: boolean }) {
  const name = LANG_ENGLISH[lang]
  const send = (e: FormEvent) => {
    e.preventDefault()
    void say.submit(say.text)
  }
  if (say.phase === 'off') return null
  const back = (
    <button type="button" onClick={say.back} className={LINK} data-testid="say-back">
      ← Back to the demo
    </button>
  )

  return (
    <div className="z-10 mt-3 flex w-full max-w-[400px] flex-col items-center gap-1.5 text-center" data-testid="say-panel">
      {say.phase === 'listening' && (
        <p className="text-caption text-mute" aria-live="polite">Speak a visit in {name}: a name, the month, BP, tablets, the next date.</p>
      )}

      {say.phase === 'typing' && (
        <form onSubmit={send} className="flex w-full items-center gap-2 rounded-full border border-line-strong bg-surface p-1 pl-4 focus-within:border-ink">
          <input
            value={say.text}
            onChange={(e) => say.setText(e.target.value)}
            lang={lang}
            aria-label={`A visit in ${name}`}
            className="min-h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none"
            data-testid="say-input"
          />
          <button type="submit" disabled={!say.text.trim()} className="press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-small font-semibold text-paper disabled:opacity-40" data-testid="say-try">
            Try <ArrowIcon className="h-4 w-4" />
          </button>
        </form>
      )}
      {say.error && <p className="rounded-xl border border-wait-line bg-wait-bg px-3 py-1.5 text-caption font-medium text-wait" role="status" data-testid="say-error">{say.error}</p>}

      {say.phase === 'result' && (
        <>
          {noVoice && <p className="text-caption text-mute" role="status" data-testid="no-voice">No {name} voice in this browser — read it on the phone</p>}
          <p className="text-small font-medium text-ink" data-testid="say-note">Nothing is saved here — open the app to save.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3">
            <SayButton say={say} label="Say another" />
            {say.voice && <button type="button" onClick={() => say.type()} className={LINK}>type it</button>}
            {back}
          </div>
        </>
      )}
      {say.phase !== 'result' && back}
    </div>
  )
}
