// "Say it in ___": the language the hero phone is playing, morphing from one
// script to the next as the demo moves on (cube-motion morph).
import MorphText from '../motion/MorphText'

export default function LangCycle({ name }: { name: string }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span>Say it in</span>
      <span className="font-semibold text-ink" aria-live="off">
        <MorphText>{name}</MorphText>
      </span>
    </span>
  )
}
