// Step 3: her name and village. Each field can be spoken (tap the small orb)
// or typed.
import { tr } from '../../i18n'
import HoldOrb from './HoldOrb'

interface Props {
  lang: string
  name: string
  village: string
  setName: (v: string) => void
  setVillage: (v: string) => void
}

const clean = (s: string) => s.replace(/[.,!?।]+$/u, '').trim()

export default function AboutStep({ lang, name, village, setName, setVillage }: Props) {
  const field =
    'min-h-14 w-full min-w-0 flex-1 rounded-2xl border border-line-strong bg-surface px-4 text-[18px] text-ink outline-none placeholder:text-mute focus:border-ink focus:shadow-[0_0_0_3px_var(--line)]'
  const row = (label: string, value: string, set: (v: string) => void, testId: string, auto?: string) => (
    <label className="block">
      <span className="text-small font-medium text-ink-2">{label}</span>
      <span className="mt-2 flex items-center gap-2">
        <input className={field} value={value} onChange={(e) => set(e.target.value)} required maxLength={80} autoComplete={auto} data-testid={testId} />
        <HoldOrb lang={lang} size={56} showText={false} label={`${tr(lang, 'ob_say_it')}: ${label}`} onText={(t) => t && set(clean(t))} />
      </span>
    </label>
  )
  return (
    <div className="mt-8 flex flex-col gap-6">
      {row(tr(lang, 'ob_name'), name, setName, 'ob-name', 'name')}
      {row(tr(lang, 'ob_village'), village, setVillage, 'ob-village')}
    </div>
  )
}
