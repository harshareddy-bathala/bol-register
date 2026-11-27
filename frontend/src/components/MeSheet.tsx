// The "Me" sheet, loaded the first time she opens it: its code and its three
// reads (profile, claim, dictionary) stay off every page load until then.
import { lazy, Suspense, useEffect, useState } from 'react'

const ProfileSheet = lazy(() => import('./ProfileSheet'))

export default function MeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [used, setUsed] = useState(open)
  useEffect(() => {
    if (open) setUsed(true)
  }, [open])
  if (!used) return null
  return (
    <Suspense fallback={null}>
      <ProfileSheet open={open} onClose={onClose} />
    </Suspense>
  )
}
