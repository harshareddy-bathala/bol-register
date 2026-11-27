// The phone tab bar plus the "Me" sheet it opens. Pages render <AppNav /> once;
// Today passes its live orb as `center`.
import { useState, type ReactNode } from 'react'
import ProfileSheet from './ProfileSheet'
import TabBar from './TabBar'

export default function AppNav({ center }: { center?: ReactNode }) {
  const [me, setMe] = useState(false)
  return (
    <>
      <TabBar center={center} onMe={() => setMe(true)} />
      <ProfileSheet open={me} onClose={() => setMe(false)} />
    </>
  )
}
