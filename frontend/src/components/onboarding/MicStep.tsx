// Step 2: hold the orb and say anything. Proves the mic works and teaches the
// one gesture the whole app uses. Without speech support it explains the
// samples and lets her continue.
import { useState } from 'react'
import { tr } from '../../i18n'
import { CheckIcon } from '../icons'
import HoldOrb from './HoldOrb'

export default function MicStep({ lang, onHeard }: { lang: string; onHeard: () => void }) {
  const [heard, setHeard] = useState('')
  return (
    <div className="mt-10 flex flex-col items-center">
      <HoldOrb space
        lang={lang}
        label={tr(lang, 'hold_to_speak')}
        testId="ob-mic"
        onText={(text) => {
          if (!text) return
          setHeard(text)
          onHeard()
        }}
      />
      {/* Reserved, so the "heard" pill does not push the Next button down. */}
      <div className="mt-2 flex min-h-12 items-start justify-center">
        {heard && (
          <p className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-small font-semibold text-paper" role="status">
            <CheckIcon className="h-4 w-4 shrink-0" /> <span className="line-clamp-2">{tr(lang, 'ob_mic_heard')}: “{heard}”</span>
          </p>
        )}
      </div>
    </div>
  )
}
