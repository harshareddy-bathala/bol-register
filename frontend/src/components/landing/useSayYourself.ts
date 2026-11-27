// "Say your own visit" on the landing page: the visitor speaks (Chrome/Edge) or
// types a visit in the hero's language, and the real parser reads it back on
// the hero phone. POST /api/demo/parse: rules only, no human check, rate
// limited, and nothing is ever saved.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ParseResult } from '../../api/types'
import { bcp47, readResults, recognizerCtor, type Recognizer } from '../../voice/speech'
import { demoFor, type DemoLang } from './demoScript'

export type SayPhase = 'off' | 'listening' | 'typing' | 'thinking' | 'result'

async function demoParse(transcript: string, lang: DemoLang, heroLang: DemoLang): Promise<ParseResult> {
  const res = await fetch('/api/demo/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ transcript, language: lang, languages: [heroLang, 'en'] }),
  })
  if (res.status === 429) throw new Error('rate_limited')
  if (!res.ok) throw new Error('server')
  return (await res.json()) as ParseResult
}

export function useSayYourself(lang: DemoLang) {
  const [phase, setPhase] = useState<SayPhase>('off')
  const [text, setText] = useState('') // what she said (live) or is typing
  const [result, setResult] = useState<ParseResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [took, setTook] = useState<{ ms: number; n: number }>({ ms: 0, n: 0 }) // parse time, and a count per result
  const rec = useRef<Recognizer | null>(null)
  const pressedAt = useRef(0)

  const abort = () => {
    const r = rec.current
    rec.current = null
    if (r) {
      r.onend = r.onresult = r.onerror = null
      r.abort()
    }
  }

  const back = useCallback(() => {
    abort()
    setPhase('off')
    setText('')
    setResult(null)
    setError(null)
  }, [])

  // A new hero language starts over; leaving the page stops the mic.
  useEffect(() => back, [lang, back])

  const submit = useCallback(
    async (said: string) => {
      const transcript = said.trim()
      if (!transcript) return
      setText(transcript)
      setError(null)
      setPhase('thinking')
      try {
        const t0 = performance.now()
        // Typed in Latin script (an English visitor) -> read back in English;
        // any Indic script -> the hero's language. Romanized words still match.
        const spoken: DemoLang = /[\u0900-\u0D7F]/.test(transcript) ? lang : 'en'
        setResult(await demoParse(transcript, spoken, lang))
        setTook((x) => ({ ms: performance.now() - t0, n: x.n + 1 }))
        setPhase('result')
      } catch (e) {
        // Keep her words on screen with a clear note; never a blank.
        setError((e as Error).message === 'rate_limited' ? 'Lots of visitors right now. Wait a minute and try again.' : 'Could not reach the server. Check the connection and try again.')
        setPhase('typing')
      }
    },
    [lang],
  )

  const type = useCallback((msg: string | null = null) => {
    abort()
    setText((t) => t || demoFor(lang).said)
    setError(msg)
    setPhase('typing')
  }, [lang])

  /** Tap: listen until she pauses. Hold: listen until she lets go. */
  const press = useCallback(() => {
    const Ctor = recognizerCtor()
    if (!Ctor) return type()
    abort()
    pressedAt.current = Date.now()
    const r = new Ctor()
    r.lang = bcp47(lang)
    r.continuous = false
    r.interimResults = true
    r.maxAlternatives = 1
    let heard = ''
    r.onresult = (e) => {
      const { final, interim } = readResults(e)
      heard = final || heard
      setText([final, interim].filter(Boolean).join(' '))
    }
    r.onerror = (e) => {
      rec.current = null
      const blocked = e.error === 'not-allowed' || e.error === 'service-not-allowed'
      type(blocked ? 'The microphone is blocked. You can type the visit instead.' : e.error === 'no-speech' ? 'Nothing heard. Try again, or type it.' : 'Voice did not work here. You can type the visit instead.')
    }
    r.onend = () => {
      rec.current = null
      if (heard.trim()) void submit(heard)
      else type('Nothing heard. Try again, or type it.')
    }
    rec.current = r
    setText('')
    setResult(null)
    setError(null)
    setPhase('listening')
    try {
      r.start()
    } catch {
      type('Voice did not work here. You can type the visit instead.')
    }
  }, [lang, submit, type])

  const release = useCallback(() => {
    if (Date.now() - pressedAt.current > 400) rec.current?.stop()
  }, [])

  useEffect(() => () => abort(), [])

  return { phase, text, setText, result, error, took, press, release, type, submit, back, voice: recognizerCtor() !== null }
}
