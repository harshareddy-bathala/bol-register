// Confirm sheet (CLAUDE.md section 9): the orb speaks the read-back, one row per
// field with an icon and the exact words heard, red when high risk, and two big
// answers. Tapping a row re-asks only that field.
import { Rise } from 'cube-motion/react'
import type { PointerEvent, ReactNode } from 'react'
import type { Candidate, ParseResult } from '../api/types'
import { tr } from '../i18n'
import type { Phase, PersonStep } from '../voice/flowState'
import { fieldLines, nameIn, plain, relationText } from './format'
import { AlertIcon, CalendarIcon, CheckIcon, ChevronIcon, DropIcon, HeartIcon, MicIcon, PersonIcon, PillIcon, PregnantIcon, ScaleIcon } from './icons'
import MorphText from './motion/MorphText'
import Orb from './motion/Orb'
import TypeInstead from './TypeInstead'

const ICONS: Record<string, (p: { className?: string }) => ReactNode> = {
  pregnancy_month: PregnantIcon, bp: HeartIcon, weight_kg: ScaleIcon, hb: DropIcon,
  medicines: PillIcon, danger_signs: AlertIcon, next_visit_date: CalendarIcon,
}

interface Props {
  draft: ParseResult
  phase: Phase
  personStep: PersonStep | null
  lang: string
  message: string
  showText: boolean
  expect: string | null
  onYes: () => void
  onNo: () => void
  listening: boolean
  speaking?: boolean
  level: number
  interim: string
  onPress: () => void
  onRelease: () => void
  onCancel: () => void
  onTapRow: (field: string) => void
  onChoose: (c: Candidate) => void
  onType: (text: string) => void
}

export default function ConfirmCard(p: Props) {
  const { draft, phase, personStep, lang, message, showText, expect, listening } = p
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)
  const person = draft.fields.person?.value
  const saved = phase === 'saved'
  const risk = draft.high_risk
  const issueFields = new Set(draft.issues.map((i) => i.field))
  const choosing = phase === 'choosing_person' && personStep === 'pick'
  const newStep = phase === 'choosing_person' && (personStep === 'is_new' || personStep === 'confirm_new')
  const askingName = phase === 'asking_field' && expect === 'person'
  const busy = phase === 'processing'
  const canYes = newStep || draft.issues.length === 0
  const orbState = listening ? 'listening' : saved ? 'saved' : busy ? 'thinking' : p.speaking ? 'speaking' : 'rest'
  const hideMessage = newStep && !showText && (message === draft.prompt || message === draft.person_readback)

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={t('field.person')}>
      <div className="scrim" aria-hidden />
      <Rise
        className={`relative flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border bg-surface sm:rounded-[28px] ${
          risk ? 'border-risk-line' : 'border-line'
        }`}
        data-testid="confirm-card"
        data-high-risk={risk}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {risk && (
          <div className="flex items-center gap-2.5 bg-risk px-5 py-3 text-surface" role="alert">
            <AlertIcon className="h-5 w-5 shrink-0" />
            <span className="text-[15px] font-semibold leading-snug">{draft.risk_text || t('high_risk')}</span>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-4">
          {/* The orb and what the app just said (large when there is no voice for this language) */}
          <div className="flex items-start gap-3">
            <Orb state={orbState} size={48} level={p.level} tone={risk ? 'risk' : undefined} icon={null} />
            <p
              className={`min-h-12 flex-1 pt-1 leading-snug text-ink-2 ${showText ? 'text-[22px] font-semibold text-ink' : 'text-[15px]'}`}
              aria-live="polite"
              data-testid="card-message"
            >
              {listening ? p.interim || t('listening') : hideMessage ? '' : message}
            </p>
          </div>

          {/* Person */}
          <button
            type="button"
            disabled={saved || busy || newStep || choosing}
            onClick={() => p.onTapRow('person')}
            data-testid="person-row"
            className={`mt-4 flex w-full items-center gap-3 border-b border-line pb-4 text-left ${askingName ? 'rounded-2xl border border-wait-line bg-wait-bg p-3' : ''}`}
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sunk text-ink">
              <PersonIcon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              {person?.name_native ? (
                <>
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[26px] font-semibold leading-tight text-ink">{nameIn(lang, person.name_native, person.name_latin)[0]}</span>
                    <span className="text-[13px] text-mute">{nameIn(lang, person.name_native, person.name_latin)[1]}</span>
                    {person.new && <span className="rounded-full bg-ink px-2 py-0.5 text-[12px] font-medium text-paper">{t('new_badge')}</span>}
                  </span>
                  <span className="block text-[14px] text-ink-2">{relationText(lang, person.relation_type, person.relation_name, person.relation_name_native)}</span>
                </>
              ) : (
                <span className="text-[26px] font-semibold leading-tight text-ink">
                  {draft.beneficiary_candidates[0]
                    ? nameIn(lang, draft.beneficiary_candidates[0].name_native, draft.beneficiary_candidates[0].name_latin)[0]
                    : askingName ? t('field.person') : '?'}{' '}
                  <span className="text-wait">?</span>
                </span>
              )}
            </span>
            {saved && (
              <span className="grid h-11 w-11 place-items-center rounded-full bg-ink text-paper">
                <CheckIcon className="h-6 w-6" />
              </span>
            )}
          </button>

          {/* Someone new? / read back the new person */}
          {newStep && (
            <div className="mt-4 rounded-2xl border border-wait-line bg-wait-bg p-4" data-testid="new-person">
              <p className="text-[18px] font-semibold text-wait">
                {personStep === 'is_new' ? draft.prompt || t('new_person_q') : t('new_person_check')}
              </p>
              {personStep === 'is_new' && (
                <button type="button" onClick={p.onNo} data-testid="not-new" className="press mt-3 min-h-12 w-full rounded-full border border-wait-line bg-surface text-[15px] font-medium text-wait">
                  {t('not_new_btn')}
                </button>
              )}
            </div>
          )}

          {/* Choosing between namesakes */}
          {choosing && (
            <div className="mt-4">
              <p className="mb-2.5 text-[15px] font-semibold text-ink">{t('choose_person')}</p>
              <div className="flex flex-col gap-2">
                {draft.beneficiary_candidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => p.onChoose(c)}
                    data-testid={`candidate-${c.id}`}
                    className="press flex min-h-16 items-center gap-3 rounded-2xl border border-line-strong bg-surface p-3.5 text-left hover:border-ink"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sunk">
                      <PersonIcon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold text-ink">
                        {nameIn(lang, c.name_native, c.name_latin)[0]} · {relationText(lang, c.relation_type, c.relation_name, c.relation_name_native)}
                      </span>
                      <span className="block text-[13.5px] text-mute">{c.village}</span>
                    </span>
                    <ChevronIcon className="h-5 w-5 text-mute" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Field rows */}
          <ul className="mt-1 divide-y divide-line">
            {fieldLines(draft.fields, lang).map(([field, text]) => {
              const Icon = ICONS[field]
              const flagged = issueFields.has(field) || expect === field
              const danger = field === 'danger_signs' || (field === 'bp' && draft.risk_reasons.includes('bp_high'))
              return (
                <li key={field}>
                  <button
                    type="button"
                    disabled={saved || busy}
                    onClick={() => p.onTapRow(field)}
                    className={`flex w-full items-start gap-3 py-3 text-left ${flagged ? 'my-1 rounded-2xl border border-wait-line bg-wait-bg px-3' : ''}`}
                  >
                    <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${danger ? 'bg-risk-bg text-risk' : 'bg-sunk text-ink'}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] text-mute">{t(`field.${field}`)}</span>
                      <span className={`nums block text-[18px] font-semibold leading-snug ${danger ? 'text-risk' : 'text-ink'}`}>{text}</span>
                      <span className="block truncate text-[12.5px] text-mute">
                        {t('heard')}: “{draft.fields[field as keyof typeof draft.fields]?.source_text}”
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          {!saved && <TypeInstead disabled={busy} onSubmit={p.onType} />}
          {!saved && (
            <button type="button" onClick={p.onCancel} className="mt-1 block min-h-11 w-full text-center text-[14px] text-mute underline-offset-4 hover:underline">
              {t('cancel')}
            </button>
          )}
        </div>

        {/* Always-visible footer: Yes, and Correct = hold (or tap) to speak */}
        {saved ? (
          <div className="flex items-center justify-center gap-2 border-t border-line px-4 py-4 text-[17px] font-semibold text-ink" role="status">
            <CheckIcon className="h-5 w-5" /> {t('saved')}
          </div>
        ) : (
          <div className="border-t border-line bg-surface p-3">
            <div className={`grid gap-2.5 ${choosing ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {!choosing && (
                <button
                  type="button"
                  onClick={p.onYes}
                  disabled={busy || listening || !canYes}
                  className="press flex min-h-16 items-center justify-center gap-2 rounded-full bg-ink text-[19px] font-semibold text-paper disabled:opacity-35"
                  data-testid="confirm-yes"
                >
                  <CheckIcon className="h-6 w-6" />
                  {plain(t('yes_btn'))}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  p.onPress()
                }}
                onPointerUp={(e) => {
                  e.preventDefault()
                  p.onRelease()
                }}
                onPointerCancel={p.onRelease}
                onContextMenu={(e) => e.preventDefault()}
                className={`press flex min-h-16 touch-none select-none items-center justify-center gap-2 rounded-full border text-[19px] font-semibold disabled:opacity-35 ${
                  listening ? 'border-ink bg-sunk text-ink' : 'border-line-strong bg-surface text-ink'
                }`}
                data-testid="confirm-correct"
              >
                {listening ? <Orb state="listening" size={28} level={p.level} icon={null} /> : <MicIcon className="h-6 w-6" />}
                <MorphText>{listening ? t('listening') : plain(t('correct_btn'))}</MorphText>
              </button>
            </div>
          </div>
        )}
      </Rise>
    </div>
  )
}
