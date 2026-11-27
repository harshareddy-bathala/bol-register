// Which providers are active (from /api/health, fetched once), and which keyed
// provider has fallen back at runtime. The status chip shows both, so the
// judges always see what is really doing the work (CLAUDE.md section 10).
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Health } from '../api/types'

let healthP: Promise<Health | null> | null = null

/** Cached health; null if the server could not be reached. */
export function providers(): Promise<Health | null> {
  healthP ??= api.health().catch(() => {
    healthP = null // try again next time
    return null
  })
  return healthP
}

/** undefined while loading, null if the server could not be reached. */
export function useProviders(): Health | null | undefined {
  const [h, setH] = useState<Health | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    void providers().then((x) => live && setH(x))
    return () => {
      live = false
    }
  }, [])
  return h
}

export type Capability = 'stt' | 'tts' | 'extractor'
const fallen = new Set<Capability>()
const listeners = new Set<() => void>()

export function reportFallback(kind: Capability, failed: boolean) {
  if (fallen.has(kind) === failed) return
  if (failed) fallen.add(kind)
  else fallen.delete(kind)
  listeners.forEach((l) => l())
}

export function useFallbacks(): ReadonlySet<Capability> {
  const [, bump] = useState(0)
  useEffect(() => {
    const l = () => bump((x) => x + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])
  return fallen
}
