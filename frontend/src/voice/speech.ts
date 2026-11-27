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

/** iPhone or iPad (iPadOS reports itself as a Mac, but a Mac has no touch screen). */
export function isAppleMobile(): boolean {
  const nav = typeof navigator === 'undefined' ? null : navigator
  if (!nav) return false
  if (/iPhone|iPad|iPod/i.test(nav.userAgent)) return true
  return /Mac/i.test(nav.platform || '') && (nav.maxTouchPoints ?? 0) > 1
}

// Profile language code -> BCP-47 tag used by speech recognition and synthesis.
export const BCP47: Record<string, string> = {
  te: 'te-IN', hi: 'hi-IN', en: 'en-IN', ta: 'ta-IN', kn: 'kn-IN', ml: 'ml-IN',
  mr: 'mr-IN', bn: 'bn-IN', gu: 'gu-IN', pa: 'pa-IN', or: 'or-IN',
}

export const bcp47 = (lang: string) => BCP47[lang] ?? 'en-IN'

/** Join the text of a result list: finals and the current interim separately. */
/** Text so far, and the lowest confidence among final results (null when the
 *  browser does not report one: Chrome often gives 0, which means "unknown"). */
export function readResults(e: SpeechRecognitionEvent): { final: string; interim: string; confidence: number | null } {
  let final = ''
  let interim = ''
  let confidence: number | null = null
  for (let i = 0; i < e.results.length; i++) {
    const r = e.results[i]
    if (r.isFinal) {
      final += r[0].transcript + ' '
      const c = r[0].confidence
      if (c > 0) confidence = confidence === null ? c : Math.min(confidence, c)
    } else interim += r[0].transcript + ' '
  }
  return { final: final.trim(), interim: interim.trim(), confidence }
}

// Transition log: always in dev; in a build only if localStorage['bol-register.debug'] = '1'
// (her own browser console only; nothing is sent anywhere).
const DEBUG = import.meta.env.DEV || (() => {
  try {
    return window.localStorage.getItem('bol-register.debug') === '1'
  } catch {
    return false
  }
})()

export const devLog = (...args: unknown[]) => {
  if (DEBUG) console.debug('[voice]', ...args)
}
