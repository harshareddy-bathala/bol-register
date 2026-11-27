// Web Speech API plumbing. TypeScript's DOM lib has the event types but not
// the SpeechRecognition class itself, so we declare the small part we use.

export interface Recognizer {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: SpeechRecognitionEvent) => void) | null
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
}

type RecognizerCtor = new () => Recognizer

export function recognizerCtor(): RecognizerCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const speechSupported = () => recognizerCtor() !== null

// Profile language code -> BCP-47 tag used by speech recognition and synthesis.
export const BCP47: Record<string, string> = {
  te: 'te-IN', hi: 'hi-IN', en: 'en-IN', ta: 'ta-IN', kn: 'kn-IN', ml: 'ml-IN',
  mr: 'mr-IN', bn: 'bn-IN', gu: 'gu-IN', pa: 'pa-IN', or: 'or-IN',
}

export const bcp47 = (lang: string) => BCP47[lang] ?? 'en-IN'

/** Join the text of a result list: finals and the current interim separately. */
export function readResults(e: SpeechRecognitionEvent): { final: string; interim: string } {
  let final = ''
  let interim = ''
  for (let i = 0; i < e.results.length; i++) {
    const r = e.results[i]
    if (r.isFinal) final += r[0].transcript + ' '
    else interim += r[0].transcript + ' '
  }
  return { final: final.trim(), interim: interim.trim() }
}

export const devLog = (...args: unknown[]) => {
  if (import.meta.env.DEV) console.debug('[voice]', ...args)
}
