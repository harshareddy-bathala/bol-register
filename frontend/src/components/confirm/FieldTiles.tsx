// The card's fields as tiles, two to a row: icon, label, value. Red for high
// risk, amber for a field being asked again. Tapping a tile re-asks only that
// field. "What was heard" (the exact words) is one toggle for all tiles.
import { useState, type ReactNode } from 'react'
import type { ParseResult } from '../../api/types'
import { tr } from '../../i18n'
import { fieldLines } from '../format'
import { AlertIcon, CalendarIcon, ChevronIcon, DropIcon, HeartIcon, PillIcon, PregnantIcon, ScaleIcon } from '../icons'

const ICONS: Record<string, (p: { className?: string }) => ReactNode> = {
  pregnancy_month: PregnantIcon, bp: HeartIcon, weight_kg: ScaleIcon, hb: DropIcon,
  medicines: PillIcon, danger_signs: AlertIcon, next_visit_date: CalendarIcon,
}

interface Props {
  draft: ParseResult
  lang: string
  expect: string | null
  disabled: boolean
  onTap: (field: string) => void
}

export default function FieldTiles({ draft, lang, expect, disabled, onTap }: Props) {
  const t = (k: string) => tr(lang, k)
  const [heard, setHeard] = useState(false)
  const issues = new Set(draft.issues.map((i) => i.field))
  const lines = fieldLines(draft.fields, lang)
  if (!lines.length) return null
  return (
    <div className="mt-4">
      <ul className="grid grid-cols-2 gap-2">
        {lines.map(([field, text]) => {
          const Icon = ICONS[field]
          const flagged = issues.has(field) || expect === field
          const danger = field === 'danger_signs' || (field === 'bp' && draft.risk_reasons.includes('bp_high'))
          const wide = field === 'danger_signs' || field === 'medicines' || text.length > 16
          const tone = flagged ? 'border-wait-line bg-wait-bg' : danger ? 'border-risk-line bg-risk-bg' : 'border-line bg-paper'
          return (
            <li key={field} className={wide ? 'col-span-2' : ''}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onTap(field)}
                data-testid={`field-${field}`}
                className={`press flex h-full w-full flex-col rounded-[18px] border p-3 text-left ${tone}`}
              >
                <span className="flex items-start gap-1.5 text-micro text-mute">
                  <Icon className={`h-4 w-4 shrink-0 ${danger ? 'text-risk' : 'text-ink'}`} />
                  {/* Labels wrap (large text, zoom); never cut to one letter */}
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t(`field.${field}`)}</span>
                  {!disabled && <ChevronIcon className="h-3.5 w-3.5 shrink-0" />}
                </span>
                <span className={`nums mt-1.5 block text-[18px] font-semibold leading-snug ${danger ? 'text-risk' : 'text-ink'}`}>{text}</span>
                {heard && (
                  <span className="mt-1 block text-micro text-mute">“{draft.fields[field as keyof typeof draft.fields]?.source_text}”</span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={() => setHeard((h) => !h)}
        aria-expanded={heard}
        className="mt-2 min-h-11 text-caption font-medium text-ink-2 underline-offset-4 hover:underline"
      >
        {t('heard')} {heard ? '▴' : '▾'}
      </button>
    </div>
  )
}
