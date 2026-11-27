// "Say it in ___": the word morphs through the six languages, each in its own
// script and Anek face (cube-motion morph, grapheme by grapheme).
import { useEffect, useState } from 'react'
import MorphText from '../motion/MorphText'

const NAMES = ['తెలుగు', 'हिंदी', 'தமிழ்', 'ಕನ್ನಡ', 'മലയാളം', 'English']

export default function LangCycle() {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => setI((n) => (n + 1) % NAMES.length), 2200)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="inline-flex items-baseline gap-2">
      <span>Say it in</span>
      <span className="font-semibold text-ink" aria-live="off">
        <MorphText>{NAMES[i]}</MorphText>
      </span>
    </span>
  )
}
