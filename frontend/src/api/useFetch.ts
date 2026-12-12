import { useCallback, useEffect, useState } from 'react'

type State<T> = { data: T | null; error: Error | null; loading: boolean }

/** Run an async loader on mount; `reload()` runs it again. */
export function useFetch<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: true })

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }))
    loader()
      .then((data) => setState({ data, error: null, loading: false }))
      // Keep the last good data on error, so a lost network does not blank the screen.
      .catch((error: Error) => setState((s) => ({ data: s.data, error, loading: false })))
    // The loader is a stable module function in every caller.
  }, [])

  // Quiet refresh (polling): no loading state, and a failure keeps what is shown.
  const refresh = useCallback(() => {
    loader().then((data) => setState({ data, error: null, loading: false })).catch(() => undefined)
  }, [])

  useEffect(reload, [reload])
  return { ...state, reload, refresh }
}
