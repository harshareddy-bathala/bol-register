// Route changes as morphs: the View Transitions API cross-fades the page and
// morphs elements that share a view-transition-name (the orb, a person's name).
// Browsers without it (Firefox) just navigate.
import { useCallback } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate, type NavigateOptions } from 'react-router'

type Doc = Document & { startViewTransition?: (cb: () => void) => unknown }

export function withTransition(update: () => void) {
  const doc = document as Doc
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!doc.startViewTransition || reduce) return update()
  doc.startViewTransition(() => flushSync(update))
}

export function useMorphNavigate() {
  const navigate = useNavigate()
  return useCallback((to: string, opts?: NavigateOptions) => withTransition(() => navigate(to, opts)), [navigate])
}
