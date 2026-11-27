import { useSyncExternalStore } from 'react'

/** Live result of a CSS media query, e.g. useMedia('(min-width: 1024px)'). */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
