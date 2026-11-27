// Text that morphs (cube-motion) whenever it changes: two faces, the new text
// always goes into the hidden one, then the faces swap.
import { Morph } from 'cube-motion/react'
import { useState, type ReactNode } from 'react'

export default function MorphText({ children, className }: { children: ReactNode; className?: string }) {
  const [faces, setFaces] = useState<{ a: ReactNode; b: ReactNode; on: boolean; last: ReactNode }>({
    a: children, b: children, on: false, last: children,
  })
  // Derive state from props during render (React's "adjust state on prop change").
  if (children !== faces.last && typeof children !== 'object') {
    setFaces((f) => (f.on ? { a: children, b: f.b, on: false, last: children } : { a: f.a, b: children, on: true, last: children }))
  }
  return <Morph className={className} active={faces.on} off={faces.a} on={faces.b} />
}
