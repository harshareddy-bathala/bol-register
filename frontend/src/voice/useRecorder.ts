// Records the hold as compressed audio (WebM/Opus in Chrome, which Sarvam STT
// accepts as-is), for the keyed speech-to-text. Audio stays in memory only.
import { useCallback, useEffect, useRef } from 'react'
import { devLog } from './speech'

const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']

export const recorderSupported = () => typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices

export function useRecorder() {
  const rec = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const starting = useRef<Promise<void> | null>(null)
  const gen = useRef(0) // a cancel while getUserMedia waits closes the late stream

  const release = () => {
    rec.current?.stream.getTracks().forEach((t) => t.stop())
    rec.current = null
  }

  const start = useCallback((): Promise<void> => {
    if (!recorderSupported()) return Promise.resolve()
    chunks.current = []
    const mine = ++gen.current
    starting.current = (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } })
        if (mine !== gen.current) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
        const r = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
        r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
        r.start(250)
        rec.current = r
      } catch (err) {
        devLog('recorder failed to start', err)
        release()
      }
    })()
    return starting.current
  }, [])

  /** Stop and return the recording (null if nothing was recorded). */
  const stop = useCallback(async (): Promise<Blob | null> => {
    await starting.current
    const r = rec.current
    if (!r) return null
    if (r.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        r.onstop = () => resolve()
        r.stop()
      })
    }
    release()
    const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' })
    chunks.current = []
    return blob.size ? blob : null
  }, [])

  const cancel = useCallback(() => {
    gen.current++
    const r = rec.current
    if (r && r.state !== 'inactive') r.stop()
    release()
    chunks.current = []
  }, [])

  useEffect(() => cancel, [cancel])

  return { start, stop, cancel }
}
