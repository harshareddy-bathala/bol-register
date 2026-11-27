// Retry what was kept on the phone while the network was down (CLAUDE.md section 10).
// Saves go out silently. A visit that was never understood opens its card again,
// but only when the flow is idle, so it never interrupts her.
import { useEffect, useRef } from 'react'
import { api, isNetworkError } from '../api/client'
import type { Phase, Source } from './flowState'
import type { PendingItem } from './pending'

const EVERY_MS = 15000
const MIN_AGE_MS = 8000
const IDLE: Phase[] = ['idle', 'retry', 'error']

interface Args {
  items: PendingItem[]
  online: boolean
  phase: Phase
  remove: (id: string) => void
  add: (item: Omit<PendingItem, 'id' | 'at'>) => void
  submit: (text: string, source: Source, lang: string) => void
  onSent: () => void
}

export function useRetryPending(a: Args) {
  const latest = useRef(a)
  latest.current = a
  const busy = useRef(false)

  const flush = async () => {
    const { items, phase, remove, add, submit, onSent } = latest.current
    if (busy.current || !items.length) return
    busy.current = true
    try {
      for (const item of items.filter((i) => i.kind === 'save' && i.body)) {
        try {
          await api.saveVisit(item.body!)
          remove(item.id)
          onSent()
        } catch (err) {
          if (isNetworkError(err)) return // still down; try again later
          // The server refused it (e.g. the next date is now in the past): ask her again.
          remove(item.id)
          add({ kind: 'parse', transcript: item.transcript, lang: item.lang, source: item.source, name: item.name })
        }
      }
      // Skip items just added, so a server that keeps failing is not hammered.
      const next = latest.current.items.find((i) => i.kind === 'parse' && Date.now() - i.at > MIN_AGE_MS)
      if (next && IDLE.includes(latest.current.phase) && phase === latest.current.phase) {
        await api.health() // only reopen the card once the server answers
        remove(next.id)
        submit(next.transcript, next.source, next.lang)
      }
    } catch {
      // health check failed: still offline
    } finally {
      busy.current = false
    }
  }

  useEffect(() => {
    if (a.online) void flush()
  }, [a.online, a.items.length])

  useEffect(() => {
    const timer = window.setInterval(() => void flush(), EVERY_MS)
    return () => window.clearInterval(timer)
  }, [])

  return { flush }
}
