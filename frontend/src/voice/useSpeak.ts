// The app's one voice. Every screen (Today's read-back, onboarding, Ask, the
// ANM reply card…) speaks through a single channel: starting a new line always
// silences the one before, at once, whichever screen started it. So two voices
// never overlap, and stop() anywhere stops everything.
//
// Order of voices for a line:
//   1. a recorded clip (onboarding's voice pack, public/voice/<lang>/<key>.mp3),
//   2. Sarvam Bulbul from POST /api/tts (with a key),
//   3. the browser's speechSynthesis, best voice for the language,
//   4. no voice: a short tone, and the caller shows the text large.
import { useCallback, useEffect, useRef, useState } from 'react'
import { providers, reportFallback } from './providers'
import { bcp47, devLog } from './speech'

// ---- the shared channel ------------------------------------------------------

let channelTurn = 0
let channelAudio: HTMLAudioElement | null = null

/** Silence whatever is playing, from any screen. */
export function hush() {
  channelTurn++
  if (channelAudio) {
    channelAudio.pause()
    channelAudio = null
  }
  try {
    window.speechSynthesis?.cancel()
  } catch {
    /* no speech synthesis */
  }
}

// Recent audio, so a line heard again (a replay, a tile tapped twice) starts at once.
const blobs = new Map<string, Blob>()
const BLOB_CACHE = 40
function remember(key: string, blob: Blob) {
  blobs.delete(key)
  blobs.set(key, blob)
  while (blobs.size > BLOB_CACHE) blobs.delete(blobs.keys().next().value as string)
}

/** FNV-1a of a line's text: the voice pack's manifest keeps it, so an edited line never plays an old clip. */
export function textHash(text: string): string {
  let h = 0x811c9dc5
  for (const ch of new TextEncoder().encode(text)) {
    h ^= ch
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

let manifest: Promise<Record<string, string>> | null = null
function voicePack(): Promise<Record<string, string>> {
  manifest ??= fetch('/voice/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
  return manifest
}

/** A recorded clip for this line, if the pack has one recorded from exactly this text. */
async function packClip(key: string, text: string, lang: string): Promise<Blob | null> {
  const id = `${lang}/${key}`
  const memo = blobs.get(`clip:${id}`)
  if (memo) return memo
  const pack = await voicePack()
  if (pack[id] !== textHash(text)) return null
  try {
    const res = await fetch(`/voice/${id}.mp3`)
    if (!res.ok) return null
    const blob = await res.blob()
    remember(`clip:${id}`, blob)
    return blob
  } catch {
    return null
  }
}

/** Sarvam audio for `text`; null if not keyed or it failed. */
async function sarvamAudio(text: string, lang: string): Promise<Blob | null> {
  const memo = blobs.get(`tts:${lang}:${text}`)
  if (memo) return memo
  const h = await providers()
  if (h?.providers.tts !== 'sarvam') return null
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language: lang }),
    })
    if (!res.ok) throw new Error(String(res.status))
    reportFallback('tts', false)
    const blob = await res.blob()
    remember(`tts:${lang}:${text}`, blob)
    return blob
  } catch (err) {
    devLog('Sarvam TTS failed, using the browser voice', err)
    reportFallback('tts', true)
    return null
  }
}

/** Warm the cache for lines likely to be heard next (e.g. the language tiles). */
export function prefetchSpeech(items: { key?: string; text: string; lang: string }[]) {
  for (const it of items) void (it.key ? packClip(it.key, it.text, it.lang) : sarvamAudio(it.text, it.lang))
}

export type SpeakResult = 'spoken' | 'no_voice'

/** The best browser voice for a language: exact tag first, then natural/online voices. */
export function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null
  const tag = bcp47(lang).toLowerCase()
  const base = tag.split('-')[0]
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
  const voices = window.speechSynthesis.getVoices().filter((v) => norm(v) === tag || norm(v).startsWith(base))
  if (!voices.length) return null
  const score = (v: SpeechSynthesisVoice) =>
    (norm(v) === tag ? 8 : 0) +
    (/natural|neural|online|google|enhanced|premium/i.test(v.name) ? 4 : 0) +
    (/female|swara|shruti|pallavi|kalpana|heera|neerja|valluvar|sapna|sobhana/i.test(v.name) ? 1 : 0) +
    (v.localService ? 0 : 1)
  return voices.reduce((a, b) => (score(b) > score(a) ? b : a))
}

export function playTone() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.35)
    osc.onended = () => void ctx.close()
  } catch {
    /* no audio available */
  }
}

let voicesReady: Promise<void> | null = null
function whenVoicesReady(): Promise<void> {
  if (!('speechSynthesis' in window)) return Promise.resolve()
  // Voices load asynchronously in Chrome.
  voicesReady ??= new Promise((resolve) => {
    if (window.speechSynthesis.getVoices().length) return resolve()
    window.speechSynthesis.addEventListener('voiceschanged', () => resolve(), { once: true })
    window.setTimeout(resolve, 1500)
  })
  return voicesReady
}

export interface SpeakOptions {
  /** A recorded clip's key in the voice pack (onboarding lines). */
  clip?: string
  /** No tone when there is no voice (a tap that only echoes a choice). */
  quiet?: boolean
}

// ---- the hook ----------------------------------------------------------------

export function useSpeak() {
  const mine = useRef(0) // this screen's latest line (a channel turn)
  const [speaking, setSpeaking] = useState(false) // drives the orb's speaking ripple
  // What is being said and how far it has got (characters), for the live caption.
  // upTo stays 0 when the voice gives no word timing; the caption then shows plain text.
  const [said, setSaid] = useState<{ text: string; upTo: number }>({ text: '', upTo: 0 })

  useEffect(() => {
    void whenVoicesReady()
  }, [])

  const playBlob = (blob: Blob, id: number) =>
    new Promise<boolean>((resolve) => {
      if (id !== channelTurn) return resolve(true)
      const url = URL.createObjectURL(blob)
      const el = new Audio(url)
      channelAudio = el
      const done = (ok: boolean) => {
        URL.revokeObjectURL(url)
        if (channelAudio === el) channelAudio = null
        resolve(ok)
      }
      el.ontimeupdate = () => {
        if (el.duration > 0) setSaid((s) => ({ ...s, upTo: Math.round((s.text.length * el.currentTime) / el.duration) }))
      }
      el.onended = () => done(true)
      el.onpause = () => done(true) // hush() pauses it
      el.onerror = () => done(false)
      el.play().catch(() => done(false)) // e.g. autoplay blocked: fall back to the browser voice
    })

  const speakTurn = async (text: string, lang: string, id: number, opts: SpeakOptions): Promise<SpeakResult> => {
    const clip = opts.clip ? await packClip(opts.clip, text, lang) : null
    if (id !== channelTurn) return 'spoken'
    if (clip && (await playBlob(clip, id))) return 'spoken'
    const blob = await sarvamAudio(text, lang)
    if (id !== channelTurn) return 'spoken'
    if (blob && (await playBlob(blob, id))) return 'spoken'
    if (id !== channelTurn) return 'spoken'
    await whenVoicesReady()
    if (id !== channelTurn) return 'spoken'
    const voice = pickVoice(lang)
    if (!voice) {
      devLog('no TTS voice for', lang)
      if (!opts.quiet) playTone()
      return 'no_voice'
    }
    window.speechSynthesis.cancel()
    return new Promise<SpeakResult>((resolve) => {
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice
      u.lang = voice.lang
      u.rate = 0.92
      // Android often never fires onend for network and Indic voices: also poll speaking,
      // and give up after a time that fits the sentence (never a fixed 12 s wait).
      let poll = 0
      let cap = 0
      const done = () => {
        window.clearInterval(poll)
        window.clearTimeout(cap)
        resolve('spoken')
      }
      u.onboundary = (e) => setSaid((s) => (s.text === text ? { text, upTo: e.charIndex + (e.charLength || 1) } : s))
      u.onend = done
      u.onerror = done
      u.onstart = () => {
        poll = window.setInterval(() => {
          const sy = window.speechSynthesis
          if (!sy.speaking && !sy.pending) done()
          if (id !== channelTurn) done()
        }, 250)
      }
      cap = window.setTimeout(done, Math.min(20000, 2500 + text.length * 110))
      window.speechSynthesis.speak(u)
    })
  }

  const speak = useCallback(async (text: string, lang: string, opts: SpeakOptions = {}): Promise<SpeakResult> => {
    if (!text) return 'spoken'
    hush() // whatever any screen was saying stops now, before we fetch anything
    const id = channelTurn
    mine.current = id
    setSpeaking(true)
    setSaid({ text, upTo: 0 })
    try {
      return await speakTurn(text, lang, id, opts)
    } finally {
      if (mine.current === id) setSpeaking(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const hasVoice = useCallback((lang: string) => pickVoice(lang) !== null, [])
  const stop = useCallback(() => {
    mine.current = -1
    setSpeaking(false)
    hush()
  }, [])

  return { speak, hasVoice, stop, speaking, said }
}
