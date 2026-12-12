// Live microphone level (Web Audio RMS) for the meter, plus simple stats so we
// can tell "silence" from "too noisy" (CLAUDE.md section 10).
import { useCallback, useEffect, useRef, useState } from 'react'
import { devLog } from './speech'

export interface LevelStats {
  peak: number // loudest frame, 0..1
  floor: number // quiet-ish level (20th percentile), 0..1
}

export function useLevelMeter() {
  const [level, setLevel] = useState(0)
  const ctxRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef(0)
  const samples = useRef<number[]>([])
  const disabled = useRef(false) // set if the mic cannot be shared with recognition
  // Bumped by every start and stop. A quick tap can call stop() while
  // getUserMedia is still waiting (often on the permission prompt); the late
  // stream then belongs to an old generation and is closed at once, so the
  // mic is never left on.
  const gen = useRef(0)

  const start = useCallback(async () => {
    if (disabled.current || !navigator.mediaDevices?.getUserMedia) return
    const mine = ++gen.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false } })
      if (mine !== gen.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      ctx.createMediaStreamSource(stream).connect(analyser)
      const buf = new Float32Array(analyser.fftSize)
      streamRef.current = stream
      ctxRef.current = ctx
      samples.current = []
      const tick = () => {
        analyser.getFloatTimeDomainData(buf)
        let sum = 0
        for (const v of buf) sum += v * v
        const rms = Math.min(1, Math.sqrt(sum / buf.length) * 4) // scaled so speech fills the meter
        samples.current.push(rms)
        setLevel(rms)
        rafRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch (err) {
      devLog('level meter unavailable', err)
      disabled.current = true
    }
  }, [])

  const stop = useCallback((): LevelStats => {
    gen.current++
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    void ctxRef.current?.close()
    streamRef.current = null
    ctxRef.current = null
    setLevel(0)
    const s = [...samples.current].sort((a, b) => a - b)
    if (!s.length) return { peak: 0, floor: 0 }
    return { peak: s[s.length - 1], floor: s[Math.floor(s.length * 0.2)] }
  }, [])

  /** Recognition on some phones cannot share the mic; call this to turn the meter off. */
  const disable = useCallback(() => {
    disabled.current = true
  }, [])

  // Leaving the screen always releases the mic.
  useEffect(() => () => void stop(), [stop])

  return { level, start, stop, disable }
}
