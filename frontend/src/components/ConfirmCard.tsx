// Confirm sheet (CLAUDE.md section 9): the orb speaks the read-back, one row per
// field with an icon and the exact words heard, red when high risk, and two big
// answers. Tapping a row re-asks only that field.
import { Rise } from 'cube-motion/react'
import { useEffect, useRef, type PointerEvent } from 'react'
import type { Candidate, ParseResult } from '../api/types'
import { tr } from '../i18n'
import type { Phase, PersonStep } from '../voice/flowState'
import Caption from './confirm/Caption'
import FieldTiles from './confirm/FieldTiles'
import SavedOverlay from './confirm/SavedOverlay'
import { nameIn, plain, relationText } from './format'
import { AlertIcon, CheckIcon, ChevronIcon, MicIcon, PersonIcon, CloseIcon } from './icons'
import MorphText from './motion/MorphText'
import HeardWords from './confirm/HeardWords'
import Orb from './motion/Orb'
import TypeInstead from './TypeInstead'
import { useDialogFocus } from '../lib/useDialogFocus'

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
  hearing?: boolean // the mic opened by itself for her answer; buttons stay live
  speaking?: boolean
  said?: { text: string; upTo: number }
  level: number
  interim: string
  onPress: () => void
  onRelease: () => void
  onCancel: () => void
  onTapRow: (field: string) => void
  onChoose: (c: Candidate) => void
  onType: (text: string) => void
  registers?: string[]
  learned?: string | null
  transcript?: string // her words, for "What it heard"
}

export default function ConfirmCard(p: Props) {
  const { draft, phase, personStep, lang, message, showText, expect, listening } = p
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)
  const person = draft.fields.person?.value
  const saved = phase === 'saved'
  const risk = draft.high_risk
  const choosing = phase === 'choosing_person' && personStep === 'pick'
  const newStep = phase === 'choosing_person' && (personStep === 'is_new' || personStep === 'confirm_new')
  const askingName = phase === 'asking_field' && expect === 'person'
  const busy = phase === 'processing'
  const canYes = newStep || draft.issues.length === 0
  const ear = listening || !!p.hearing
  const orbState = ear ? 'listening' : saved ? 'saved' : busy ? 'thinking' : p.speaking ? 'speaking' : 'rest'
  const hideMessage = newStep && !showText && (message === draft.prompt || message === draft.person_readback)
  // High risk is said once on screen: the red banner (only once the card is past
  // "who is it?"), so the risk sentence is left out of the caption (it is still spoken).
  const showRisk = risk && !choosing && !newStep && !askingName
  const shown = stripRisk(message, draft.risk_text)
  // After a candidate pick the person row slides under her finger: a quick second
  // tap must not re-ask the name.
  const pickedAt = useRef(0)
  const choose = (c: Candidate) => {
    pickedAt.current = Date.now()
    p.onChoose(c)
  }
  const tapPerson = () => {
    if (Date.now() - pickedAt.current < 600) return
    p.onTapRow('person')
  }

  // Keyboard and screen readers: focus lands on what the app is saying (the
  // question), Tab stays in the card, Escape cancels, and focus returns on close.
  const box = useRef<HTMLDivElement>(null)
  const said = useRef<HTMLParagraphElement>(null)
  const yes = useRef<HTMLButtonElement>(null)
  useDialogFocus(box, true, said)
  const cancel = p.onCancel
  useEffect(() => {
    if (saved) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && cancel()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [saved, cancel])
  // After she picks one of the namesakes, the next step is "yes": focus it.
  const wasChoosing = useRef(choosing)
  useEffect(() => {
    if (wasChoosing.current && !choosing) {
      requestAnimationFrame(() => (yes.current && !yes.current.disabled ? yes.current : said.current)?.focus({ preventScroll: true }))
    }
    wasChoosing.current = choosing
  }, [choosing])

  return (
    <div
      ref={box}
      className="fixed inset-0 z-30 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('confirm_label')}
      aria-describedby="card-message"
    >
      <div className="scrim" aria-hidden />
      <Rise
        className={`relative flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border bg-surface sm:rounded-[28px] ${
          risk ? 'border-risk-line' : 'border-line'
        }`}
        data-testid="confirm-card"
        data-high-risk={risk}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {showRisk && (
          <div className="flex items-center gap-3 bg-risk-fill px-5 py-3.5 text-on-risk" role="alert">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface/15">
              <AlertIcon className="h-5 w-5" />
            </span>
            <span className="text-[16px] font-semibold leading-snug">{draft.risk_text || t('high_risk')}</span>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-4">
          {/* The orb and what the app just said (large when there is no voice for this language) */}
          <div className="flex items-start gap-3">
            <Orb state={orbState} size={48} level={p.level} tone={risk ? 'risk' : undefined} icon={null} />
            <p ref={said} id="card-message" tabIndex={-1} className="flex flex-1 outline-none" aria-live="polite" data-testid="card-message">
              <Caption
                text={ear ? p.interim || t('listening') : hideMessage ? '' : shown}
                upTo={p.said && message.startsWith(p.said.text.slice(0, 24)) ? Math.min(p.said.upTo, shown.length) : 0}
                active={!!p.speaking && !ear}
                large={showText}
              />
            </p>
          </div>

          {/* Person */}
          <button
            type="button"
            disabled={saved || busy || newStep || choosing}
            onClick={tapPerson}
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
                    <span className="text-[26px] font-semibold leading-snug text-ink">{nameIn(lang, person.name_native, person.name_latin, person.name_display)[0]}</span>
                    <span className="text-[13px] text-mute">{nameIn(lang, person.name_native, person.name_latin, person.name_display)[1]}</span>
                    {person.new && <span className="rounded-full bg-ink px-2 py-0.5 text-[12px] font-medium text-paper">{t('new_badge')}</span>}
                  </span>
                  <span className="mt-1 block text-[14px] text-ink-2">{relationText(lang, person.relation_type, person.relation_name, person.relation_name_native, person.relation_display)}</span>
                </>
              ) : (
                <span className="text-[26px] font-semibold leading-snug text-ink">
                  {draft.beneficiary_candidates[0]
                    ? nameIn(lang, draft.beneficiary_candidates[0].name_native, draft.beneficiary_candidates[0].name_latin, draft.beneficiary_candidates[0].name_display)[0]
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
                <button type="button" onClick={p.onNo} data-testid="not-new" className="press mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-wait-line bg-surface text-[15px] font-medium text-wait">
                  <CloseIcon className="h-4 w-4" />
                  {plain(t('not_new_btn'))}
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
                    onClick={() => choose(c)}
                    data-testid={`candidate-${c.id}`}
                    className="press flex min-h-16 items-center gap-3 rounded-2xl border border-line-strong bg-surface p-3.5 text-left hover:border-ink"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sunk">
                      <PersonIcon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold text-ink">
                        {nameIn(lang, c.name_native, c.name_latin, c.name_display)[0]} · {relationText(lang, c.relation_type, c.relation_name, c.relation_name_native, c.relation_display)}
                      </span>
                      <span className="block text-[13.5px] text-mute">{c.village}</span>
                    </span>
                    <ChevronIcon className="h-5 w-5 text-mute" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <FieldTiles draft={draft} lang={lang} expect={expect} disabled={saved || busy} onTap={p.onTapRow} />
          {!saved && !choosing && !newStep && <HeardWords transcript={p.transcript ?? ''} draft={draft} lang={lang} />}

          {!saved && <TypeInstead lang={lang} disabled={busy} onSubmit={p.onType} />}
          {!saved && (
            <button type="button" onClick={p.onCancel} data-testid="confirm-cancel" className="mt-1 block min-h-11 w-full text-center text-[14px] text-mute underline-offset-4 hover:underline">
              {t('cancel')}
            </button>
          )}
        </div>

        {/* Always-visible footer: Yes, and Correct = hold (or tap) to speak */}
        {saved && <SavedOverlay lang={lang} risk={risk} riskText={draft.risk_text || t('tell_anm')} registers={p.registers} learned={p.learned} name={person ? nameIn(lang, person.name_native ?? '', person.name_latin ?? '', person.name_display)[0] : undefined} />}
        {saved ? null : (
          <div className="border-t border-line bg-surface p-3">
            <div className={`grid gap-2.5 ${choosing ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {!choosing && (
                <button
                  ref={yes}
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

/** The read-back without the spoken risk sentence at its end (the banner shows it). */
function stripRisk(message: string, riskText: string): string {
  if (!riskText || !message.endsWith(riskText)) return message
  return message.slice(0, -riskText.length).trimEnd() || message
}
