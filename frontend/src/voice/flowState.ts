// Voice flow states and pure helpers (CLAUDE.md section 9).
// idle → listening → processing → confirming → awaiting_answer → saved,
// plus asking_field, choosing_person, retry, error.
import type { Candidate, Issue, ParseResult, SaveVisitResult } from '../api/types'

export type Phase =
  | 'idle' | 'listening' | 'processing' | 'confirming' | 'awaiting_answer' | 'saved'
  | 'asking_field' | 'choosing_person' | 'retry' | 'error'

export type Source = 'voice' | 'sample' | 'typed'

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
}

export const initialFlow = (lang: string): FlowState => ({
  phase: 'idle', lang, source: 'voice', transcript: '', draft: null, personId: null, expect: null,
  message: '', showText: false, noFields: 0, unclear: 0, saved: null, suggestLang: null, resume: null,
  voiceLang: null,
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
    issues: draft.issues.filter((i) => i.code !== 'ambiguous_person'),
    prompt: '',
    fields: {
      ...draft.fields,
      person: {
        value: {
          beneficiary_id: c.id, name_native: c.name_native, name_latin: c.name_latin,
          relation_type: c.relation_type, relation_name: c.relation_name, relation_name_native: c.relation_name_native,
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
  const kept = draft.issues.filter((i) => !i.field || !changed.has(i.field))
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
