// Step 1: her languages, up to three, in order. Tapping a tile also says its
// name in that language. The screen switches to her first pick.
import { LANG_NAMES, SUPPORTED } from '../../i18n'
import { CheckIcon } from '../icons'

interface Props {
  langs: string[]
  onToggle: (code: string) => void
  label: string
  first?: string // the visitor's language, listed first
}

export default function LanguagesStep({ langs, onToggle, label, first }: Props) {
  const order = first && SUPPORTED.includes(first as never) ? [first, ...SUPPORTED.filter((c) => c !== first)] : SUPPORTED
  return (
    <div className="mt-6 grid grid-cols-2 gap-2.5" role="group" aria-label={label}>
      {order.map((code) => {
        const rank = langs.indexOf(code)
        const on = rank >= 0
        return (
          <button
            key={code}
            type="button"
            onClick={() => onToggle(code)}
            aria-pressed={on}
            data-testid={`lang-${code}`}
            lang={code}
            className={`press relative flex min-h-[92px] flex-col justify-end rounded-[22px] border p-4 text-left ${
              on ? 'border-ink bg-ink text-paper' : 'border-line bg-surface text-ink hover:border-line-strong'
            }`}
          >
            <span className="text-[25px] font-semibold leading-none">{LANG_NAMES[code]}</span>
            {on ? (
              <span className="nums absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-paper text-[13px] font-semibold text-ink">{rank + 1}</span>
            ) : (
              <span className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full border border-line text-transparent">
                <CheckIcon className="h-4 w-4" />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
