// A step's title with a "listen again" button (a stop square while it speaks):
// every onboarding line is also spoken, for an ASHA who would rather listen than read.
import { SpeakerIcon } from '../icons'
import Orb from '../motion/Orb'

interface Props {
  id: string
  title: string
  hint?: string
  speaking: boolean
  onReplay: () => void
  replayLabel: string
}

export default function StepHead({ id, title, hint, speaking, onReplay, replayLabel }: Props) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h2 id={id} className="font-display text-[32px] leading-[1.12] text-ink">{title}</h2>
        {hint && <p className="mt-2 text-body text-ink-2">{hint}</p>}
      </div>
      <button
        type="button"
        onClick={onReplay}
        aria-label={replayLabel}
        title={replayLabel}
        className="press mt-1 grid h-12 w-12 shrink-0 place-items-center rounded-full border border-line-strong text-ink hover:border-ink"
      >
        {speaking ? <span className="relative grid place-items-center"><Orb state="speaking" size={30} icon={null} /><span className="absolute h-2.5 w-2.5 rounded-[2px] bg-paper" aria-hidden /></span> : <SpeakerIcon className="h-5 w-5" />}
      </button>
    </div>
  )
}
