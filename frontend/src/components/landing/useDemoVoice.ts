// The landing page's "listen" buttons: speak a line in a language with the
// browser's own voice. With no voice for that language it says so (and the
// caller shows the text), never failing silently. Speech stops on unmount.
import { useCallback, useEffect, useState } from 'react'
import { bcp47 } from '../../voice/speech'
import { pickVoice } from '../../voice/useSpeak'

export function useDemoVoice() {
  const [playing, setPlaying] = useState(false)
  const [noVoice, setNoVoice] = useState<string | null>(null) // the language with no voice

  const stop = useCallback(() => {
    window.speechSynthesis?.cancel()
    setPlaying(false)
  }, [])

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  /** Speak `text` in `lang`; false when this browser has no voice for it. */
  const speak = useCallback((text: string, lang: string): boolean => {
    const synth = window.speechSynthesis
    synth?.cancel()
    const voice = synth ? pickVoice(lang) : null
    if (!synth || !voice) {
      setPlaying(false)
      setNoVoice(lang)
      return false
    }
    setNoVoice(null)
    const u = new SpeechSynthesisUtterance(text)
    u.voice = voice
    u.lang = voice.lang || bcp47(lang)
    u.rate = 0.95
    u.onend = u.onerror = () => setPlaying(false)
    setPlaying(true)
    synth.speak(u)
    return true
  }, [])

  const clear = useCallback(() => setNoVoice(null), [])
  return { speak, stop, playing, noVoice, clear }
}
