// Confirm card overlay (CLAUDE.md section 9): one row per field with an icon,
// red when high risk, big Yes / Correct buttons. Tapping a row re-asks that field.
import type { PointerEvent, ReactNode } from 'react'
import type { Candidate, ParseResult } from '../api/types'
import { tr } from '../i18n'
import type { Phase } from '../voice/flowState'
import { fieldLines, relationText } from './format'
import TypeInstead from './TypeInstead'
import { AlertIcon, CalendarIcon, CheckIcon, DropIcon, HeartIcon, PersonIcon, PillIcon, PregnantIcon, ScaleIcon } from './icons'

const ICONS: Record<string, (p: { className?: string }) => ReactNode> = {
  pregnancy_month: PregnantIcon, bp: HeartIcon, weight_kg: ScaleIcon, hb: DropIcon,
  medicines: PillIcon, danger_signs: AlertIcon, next_visit_date: CalendarIcon,
}

interface Props {
  draft: ParseResult
  phase: Phase
  lang: string
  message: string
  showText: boolean
  expect: string | null
  onYes: () => void
  listening: boolean
  level: number
  interim: string
  onPress: () => void
  onRelease: () => void
  onCancel: () => void
  onTapRow: (field: string) => void
  onChoose: (c: Candidate) => void
  onType: (text: string) => void
}

export default function ConfirmCard({ draft, phase, lang, message, showText, expect, onYes, listening, level, interim, onPress, onRelease, onCancel, onTapRow, onChoose, onType }: Props) {
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)
  const person = draft.fields.person?.value
  const saved = phase === 'saved'
  const risk = draft.high_risk
  const issueFields = new Set(draft.issues.map((i) => i.field))
  const choosing = phase === 'choosing_person'
  const busy = phase === 'processing'

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/40 sm:items-center" role="dialog" aria-modal="true" aria-label={t('field.person')}>
      <div
        className={`flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border-4 bg-white shadow-2xl sm:rounded-3xl ${
          risk ? 'border-red-600' : saved ? 'border-emerald-500' : 'border-teal-600'
        }`}
        data-testid="confirm-card"
        data-high-risk={risk}
      >
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {risk && (
          <div className="-mx-4 -mt-4 mb-3 flex items-center gap-2 rounded-t-2xl bg-red-600 px-4 py-3 text-white" role="alert">
            <AlertIcon className="h-6 w-6 shrink-0" />
            <span className="font-bold">{draft.risk_text || t('high_risk')}</span>
          </div>
        )}

        {/* Person */}
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-800">
            <PersonIcon className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            {person && !person.new ? (
              <>
                <p className="text-xl font-bold text-slate-900">
                  {person.name_native} <span className="text-sm font-normal text-slate-500">{person.name_latin}</span>
                </p>
                <p className="text-sm text-slate-600">{relationText(lang, person.relation_type, person.relation_name, person.relation_name_native)}</p>
              </>
            ) : (
              <p className="text-xl font-bold text-slate-900">
                {draft.beneficiary_candidates[0]?.name_native ?? '?'} <span className="text-amber-700">?</span>
              </p>
            )}
          </div>
          {saved && <CheckIcon className="h-12 w-12 rounded-full bg-emerald-500 p-2 text-white" />}
        </div>

        {/* Choosing between namesakes */}
        {choosing && (
          <div className="mt-3">
            <p className="mb-2 font-semibold text-amber-800">{t('choose_person')}</p>
            <div className="flex flex-col gap-2">
              {draft.beneficiary_candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChoose(c)}
                  data-testid={`candidate-${c.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-left"
                >
                  <PersonIcon className="h-6 w-6 text-amber-700" />
                  <span>
                    <span className="block font-bold">{c.name_native} · {relationText(lang, c.relation_type, c.relation_name, c.relation_name_native)}</span>
                    <span className="block text-sm text-slate-600">{c.village}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Field rows */}
        <ul className="mt-2 divide-y divide-slate-100">
          {fieldLines(draft.fields, lang).map(([field, text]) => {
            const Icon = ICONS[field]
            const flagged = issueFields.has(field) || expect === field
            const danger = field === 'danger_signs' || (field === 'bp' && draft.risk_reasons.includes('bp_high'))
            return (
              <li key={field}>
                <button
                  type="button"
                  disabled={saved || busy}
                  onClick={() => onTapRow(field)}
                  className={`flex w-full items-start gap-3 py-2 text-left ${flagged ? 'rounded-lg bg-amber-50 px-2 ring-2 ring-amber-400' : ''}`}
                >
                  <Icon className={`mt-0.5 h-6 w-6 shrink-0 ${danger ? 'text-red-600' : 'text-teal-700'}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-slate-500">{t(`field.${field}`)}</span>
                    <span className={`block text-lg font-semibold ${danger ? 'text-red-700' : 'text-slate-900'}`}>{text}</span>
                    <span className="block truncate text-xs text-slate-400">
                      {t('heard')}: “{draft.fields[field as keyof typeof draft.fields]?.source_text}”
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        {/* What the app said (large when there is no voice for this language) */}
        {message && (
          <p className={`mt-3 rounded-xl bg-slate-100 p-3 text-slate-800 ${showText ? 'text-xl font-semibold' : 'text-sm'}`} aria-live="polite">
            {message}
          </p>
        )}

        {!saved && <TypeInstead disabled={busy} onSubmit={onType} />}
        {!saved && (
          <button type="button" onClick={onCancel} className="mt-1 min-h-12 w-full text-sm text-slate-500 underline">
            {t('cancel')}
          </button>
        )}
      </div>

      {/* Always-visible footer: Yes, and Correct = hold (or tap) to speak */}
      {!saved && (
        <div className="border-t border-slate-200 bg-white p-3">
          {listening && (
            <p className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-center text-base text-slate-800" aria-live="polite">
              {interim || t('listening')}
            </p>
          )}
          <div className={`grid gap-3 ${choosing ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {!choosing && (
              <button
                type="button"
                onClick={onYes}
                disabled={busy || listening || draft.issues.length > 0}
                className="min-h-16 rounded-2xl bg-emerald-600 text-xl font-bold text-white disabled:opacity-40"
                data-testid="confirm-yes"
              >
                {t('yes_btn')}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
                e.preventDefault()
                e.currentTarget.setPointerCapture(e.pointerId)
                onPress()
              }}
              onPointerUp={(e) => {
                e.preventDefault()
                onRelease()
              }}
              onPointerCancel={onRelease}
              onContextMenu={(e) => e.preventDefault()}
              style={listening ? { boxShadow: `0 0 0 ${4 + Math.round(level * 16)}px rgba(220,38,38,0.25)` } : undefined}
              className={`min-h-16 touch-none select-none rounded-2xl text-xl font-bold disabled:opacity-40 ${
                listening ? 'bg-red-600 text-white' : 'border-2 border-slate-400 text-slate-800'
              }`}
              data-testid="confirm-correct"
            >
              {listening ? `🎤 ${t('listening')}` : t('correct_btn')}
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  )
}
