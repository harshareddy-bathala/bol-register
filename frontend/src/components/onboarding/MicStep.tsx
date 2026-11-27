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
      <HoldOrb
        lang={lang}
        label={tr(lang, 'hold_to_speak')}
        testId="ob-mic"
        onText={(text) => {
          if (!text) return
          setHeard(text)
          onHeard()
        }}
      />
      {heard && (
        <p className="mt-2 flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-small font-semibold text-paper" role="status">
          <CheckIcon className="h-4 w-4" /> {tr(lang, 'ob_mic_heard')}: “{heard}”
        </p>
      )}
    </div>
  )
}
