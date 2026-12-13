// Light theme by default; dark only when chosen in the Me sheet (or the ANM / landing toggle).
// The choice is stored per browser and applied before first paint (index.html).
import { useCallback, useSyncExternalStore } from 'react'

const KEY = 'bol-register.theme'
type Theme = 'light' | 'dark'

const current = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
const listeners = new Set<() => void>()

function apply(theme: Theme) {
  const root = document.documentElement
  if (theme === 'dark') root.dataset.theme = 'dark'
  else delete root.dataset.theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#0b0b0b' : '#fafafa')
  try {
    window.localStorage.setItem(KEY, theme)
  } catch {
    /* storage blocked: the choice lasts until reload */
  }
  listeners.forEach((f) => f())
}

export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    current,
    () => 'light' as Theme,
  )
  const toggle = useCallback(() => apply(current() === 'dark' ? 'light' : 'dark'), [])
  return { theme, toggle }
}
