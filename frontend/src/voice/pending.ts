// Offline queue (CLAUDE.md section 10): when the network fails, keep what she
// said on the phone and retry when it is back. Two kinds of item:
//  - 'parse': a spoken visit that could not be understood yet (the card opens when back online)
//  - 'save':  a confirmed visit that could not be saved yet (sent silently when back online)
// Stored in localStorage so a page reload does not lose it. Only on her own
// phone, never sent anywhere else, removed as soon as the server has it.
import { useCallback, useEffect, useState } from 'react'
import type { SaveVisitBody } from '../api/client'
import type { Source } from './flowState'

export interface PendingItem {
  id: string
  at: number // ms since epoch
  kind: 'parse' | 'save'
  transcript: string
  lang: string
  source: Source
  name?: string // for showing on the card
  body?: SaveVisitBody // kind === 'save'
}

const KEY = 'bol-register.pending.v1'

function load(): PendingItem[] {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as PendingItem[]) : []
  } catch {
    return []
  }
}

function store(items: PendingItem[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // Storage full or blocked (private mode): the in-memory list still works.
  }
}

export function usePending() {
  const [items, setItems] = useState<PendingItem[]>(load)
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  const update = useCallback((fn: (xs: PendingItem[]) => PendingItem[]) => {
    setItems((xs) => {
      const next = fn(xs)
      store(next)
      return next
    })
  }, [])

  const add = useCallback((item: Omit<PendingItem, 'id' | 'at'>) => {
    update((xs) => [...xs, { ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now() }])
  }, [update])

  const remove = useCallback((id: string) => update((xs) => xs.filter((x) => x.id !== id)), [update])

  return { items, online, add, remove }
}
