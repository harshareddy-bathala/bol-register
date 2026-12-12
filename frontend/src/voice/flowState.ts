// Voice flow states and pure helpers (CLAUDE.md section 9).
// idle → listening → processing → confirming → awaiting_answer → saved,
// plus asking_field, choosing_person, retry, error.
import type { AskResult, Candidate, Issue, ParseResult, SaveVisitResult } from '../api/types'

export type Phase =
  | 'idle' | 'listening' | 'processing' | 'confirming' | 'awaiting_answer' | 'saved'
  | 'asking_field' | 'choosing_person' | 'retry' | 'error'

export type Source = 'voice' | 'sample' | 'typed'

/** Sub-steps of choosing_person: pick a namesake, "someone new?", read back the new person. */
export type PersonStep = 'pick' | 'is_new' | 'confirm_new'

export interface FlowState {
  phase: Phase
  lang: string // language of the current visit (speech + read-back)
  source: Source
  transcript: string // the visit as spoken, saved verbatim
  draft: ParseResult | null // the open confirm card
  personId: number | null
  expect: string | null // field we just asked for
  message: string // the last thing said / shown
  showText: boolean // no TTS voice: show the message large
  noFields: number // no_fields in a row (2 -> suggest second language)
  unclear: number // unclear answers to "సరేనా?"
  saved: SaveVisitResult | null
  suggestLang: string | null
  resume: Phase | null // where to go back to after listening
  voiceLang: string | null // language she chose to speak in (null = her main language)
  personStep: PersonStep | null
  standalone: boolean // "కొత్త పేరు, సుజాత, ..." on its own: add the person, no visit
  ask: AskResult | null // answer to "రేపు ఎవరి ఇంటికి వెళ్లాలి?" (shown as cards)
  stt: 'browser' | 'sarvam' // which speech-to-text produced the visit transcript
  heardName: string | null // a name heard but matched to nobody; learned if she then picks someone
  hearing: boolean // the mic opened by itself for her answer (shown as listening)
  tap: boolean // listening after a click/tap (not a hold): ends at a pause, or on Stop
}

export const initialFlow = (lang: string): FlowState => ({
  phase: 'idle', lang, source: 'voice', transcript: '', draft: null, personId: null, expect: null,
  message: '', showText: false, noFields: 0, unclear: 0, saved: null, suggestLang: null, resume: null, hearing: false, tap: false,
  voiceLang: null, personStep: null, standalone: false, ask: null,
  stt: 'browser', heardName: null,
})

/** Phases in which new speech is an answer to the open card, not a new visit. */
export const ANSWER_PHASES: Phase[] = ['confirming', 'awaiting_answer', 'asking_field', 'choosing_person']

export const isPersonIssue = (i: Issue) => i.field === 'person'

export function firstFieldIssue(issues: Issue[]): Issue | undefined {
  return issues.find((i) => i.field && i.field !== 'person')
}

/** Put the chosen namesake on the card and drop the ambiguity issue. */
export function withPerson(draft: ParseResult, c: Candidate): ParseResult {
  const spoken = draft.fields.person?.source_text ?? c.name_native
  return {
    ...draft,
    beneficiary_candidates: [c],
    issues: draft.issues.filter((i) => i.field !== 'person'),
    prompt: '',
    fields: {
      ...draft.fields,
      person: {
        value: {
          beneficiary_id: c.id, name_native: c.name_native, name_latin: c.name_latin,
          relation_type: c.relation_type, relation_name: c.relation_name, relation_name_native: c.relation_name_native,
          name_display: c.name_display, relation_display: c.relation_display,
        },
        source_text: spoken,
        confidence: 1,
      },
    },
  }
}

/** Apply a correction result (server already merged fields) onto the card. */
export function withCorrection(draft: ParseResult, res: ParseResult): ParseResult {
  const changed = new Set(res.changed_fields)
  // Keep issues for fields that did not change; take fresh ones for those that did.
  // 'visit' (only a name was heard) is answered by any field she now says.
  const kept = draft.issues.filter((i) => !i.field || !(changed.has(i.field) || (i.field === 'visit' && changed.size)))
  return {
    ...draft,
    fields: { ...res.fields, person: draft.fields.person ?? res.fields.person },
    issues: [...kept.filter((i) => i.field !== null), ...res.issues.filter((i) => i.field && changed.has(i.field))],
    high_risk: res.high_risk,
    risk_reasons: res.risk_reasons,
    risk_text: res.risk_text,
  }
}

export const needsPerson = (d: ParseResult, personId: number | null) =>
  personId === null && d.issues.some((i) => i.code === 'ambiguous_person')

/** Merge the answer to "పేరు చెప్పండి" (intent 'person') onto the card; other fields stay. */
export function withPersonAnswer(draft: ParseResult, res: ParseResult): ParseResult {
  return {
    ...draft,
    fields: { ...draft.fields, person: res.fields.person },
    beneficiary_candidates: res.beneficiary_candidates,
    issues: [...draft.issues.filter((i) => i.field !== 'person'), ...res.issues],
    prompt: res.prompt,
    readback: res.readback || draft.readback,
    person_readback: res.person_readback,
    visit_type: !draft.visit_type || draft.visit_type === 'general' ? res.visit_type : draft.visit_type,
  }
}

/** Merge an edit of the new person's name/relation (intent 'new_person') onto the card. */
export function withNewPerson(draft: ParseResult, res: ParseResult): ParseResult {
  return { ...draft, fields: { ...draft.fields, person: res.fields.person }, person_readback: res.person_readback }
}

export const personIssue = (d: ParseResult) =>
  d.issues.find((i) => i.code === 'unknown_person' || i.code === 'missing_name')?.code ?? null
