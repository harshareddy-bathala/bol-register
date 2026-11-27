// Step 4: one practice visit in her language. She can say the sentence (hold
// the orb) or use it as a sample; either way Today opens with the read-back.
import { tr } from '../../i18n'
import { PRACTICE } from '../../samples'
import { PlayIcon } from '../icons'
import Button from '../ui/Button'
import HoldOrb from './HoldOrb'

export const PRACTICE_SAID_KEY = 'bol-register.practice-said'

export default function PracticeStep({ lang, onGo }: { lang: string; onGo: (said?: string) => void }) {
  return (
    <div className="mt-6 flex flex-col">
      <blockquote className="rounded-[24px] border border-line bg-surface p-5 text-[20px] leading-relaxed text-ink" lang={lang}>
        “{PRACTICE[lang] ?? PRACTICE.en}”
      </blockquote>
      <div className="mt-8">
        <HoldOrb lang={lang} size={104} label={tr(lang, 'ob_practice_say')} onText={(t) => t && onGo(t)} />
      </div>
      <Button variant="secondary" size="lg" onClick={() => onGo()} className="mt-4" icon={<PlayIcon className="h-5 w-5" />} data-testid="ob-practice">
        {tr(lang, 'ob_practice_sample')}
      </Button>
    </div>
  )
}
