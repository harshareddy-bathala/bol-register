// Screens behind the human check (/app/*, /anm/*). Unverified visitors are sent
// to the landing page, which opens the check and comes back here afterwards.
import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { checkUrl, humanVerified } from '../api/human'

export default function RequireHuman({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState<boolean | null>(null)
  const loc = useLocation()

  useEffect(() => {
    let live = true
    void humanVerified().then((v) => live && setOk(v))
    return () => {
      live = false
    }
  }, [])

  if (ok === null) return <div className="min-h-dvh bg-paper" aria-busy="true" />
  if (!ok) return <Navigate to={checkUrl(loc.pathname + loc.search)} replace />
  return <>{children}</>
}
