// Shapes returned by the FastAPI backend (keep in sync with backend/app/routes).

export interface Health {
  status: string
  providers: { stt: 'browser' | 'sarvam'; tts: 'browser' | 'sarvam'; extractor: 'rules' | 'llm' }
  keys: { sarvam: boolean; llm: boolean }
  human_check?: boolean
  /** DEMO_SANDBOX: this browser has its own copy of the sample data. */
  sandbox?: boolean
}

export interface PairResult {
  code: string
  url: string
  qr_svg: string
  expires_in: number
}

export interface Profile {
  id: number
  name: string
  languages: string[]
  village: string
  phc: string
  /** This browser's UI language, if not languages[0] (set by Skip). */
  ui?: string
}

export type RelationType = 'wife_of' | 'daughter_of' | 'mother_of' | '' // '' = not said yet

export interface DueItem {
  due_id: number
  due_date: string
  kind: string
  overdue: boolean
  days_overdue: number
  beneficiary_id: number
  name_native: string
  name_latin: string
  relation_type: RelationType
  relation_name: string
  relation_name_native: string | null
  /** Server-built, in the requested language ("लक्ष्मी", "सुरेश की पत्नी"); absent in old phone copies. */
  name_display?: string
  relation_display?: string
  village: string
  category: 'pregnant' | 'mother' | 'child'
  high_risk: boolean
  risk_reasons: string[]
}

export interface TodayResponse {
  date: string
  items: DueItem[]
  visited: VisitedItem[]
  /** The ANM's replies she has not heard yet (12 Dec). Missing in old phone copies. */
  replies?: ReferralRow[]
}

export type ReferralOutcome = 'will_visit' | 'come_to_phc' | 'seen_at_phc' | 'follow_up_done'

/** A high-risk visit sent to the ANM, and her reply (backend/app/referrals.py). */
export interface ReferralRow {
  id: number
  beneficiary_id: number
  visit_id: number
  status: 'open' | 'answered' | 'cancelled'
  outcome: ReferralOutcome | null
  note: string
  reasons: string[]
  created_at: string
  answered_at: string | null
  heard_at: string | null
  name_native: string
  name_latin: string
  name_display: string
  relation_display: string
  /** The reply, spoken form, in the requested language ("ANM జవాబు: …"). */
  text: string
  /** The same without the "Reply from the ANM:" lead, shown under the card title. */
  body?: string
  visit?: { date: string; bp: string | null; danger_signs: string[]; transcript: string } | null
}

// ---- Parse / visits (keep in sync with backend/app/parser/parse.py) ----

export interface FieldValue<T = unknown> {
  value: T
  source_text: string
  confidence: number
}

export interface Bp {
  sys: number
  dia: number | null
}

export interface Medicine {
  name: 'IFA' | 'Calcium' | 'Td' | string
  quantity: number | null
  given: boolean
}

export interface PersonValue {
  beneficiary_id?: number
  new?: boolean
  name_native: string
  name_latin: string
  relation_type?: RelationType
  relation_name?: string
  relation_name_native?: string | null
  /** Server-built, in the requested language ("लक्ष्मी", "सुरेश की पत्नी"); absent in old phone copies. */
  name_display?: string
  relation_display?: string
}

export interface Fields {
  person?: FieldValue<PersonValue | null>
  pregnancy_month?: FieldValue<number>
  bp?: FieldValue<Bp>
  weight_kg?: FieldValue<number>
  hb?: FieldValue<number>
  medicines?: FieldValue<Medicine[]>
  danger_signs?: FieldValue<string[]>
  next_visit_date?: FieldValue<string | null>
}

export interface Candidate {
  id: number
  name_native: string
  name_latin: string
  relation_type: RelationType
  relation_name: string
  relation_name_native: string | null
  /** Server-built, in the requested language ("लक्ष्मी", "सुरेश की पत्नी"); absent in old phone copies. */
  name_display?: string
  relation_display?: string
  village: string
  category: string
  score: number
}

export interface Issue {
  code: string
  field: string | null
}

export type Intent =
  | 'visit' | 'correction' | 'confirm_yes' | 'confirm_no' | 'ask_today' | 'ask_tomorrow' | 'ask_incentive' | 'new_person' | 'person' | 'unclear'
  /** A question said into the main orb ("who is high risk?"): Ask answers it. */
  | 'ask_other'
  /** "Lakshmi not at home": her due visit moves (to the day said, else tomorrow); nothing is recorded. */
  | 'not_home'
  /** "what can you do?": prompt holds a one-line help with examples. */
  | 'help'

export interface ParseResult {
  intent: Intent
  language: string
  fields: Fields
  beneficiary_candidates: Candidate[]
  issues: Issue[]
  changed_fields: string[]
  visit_type: string | null
  high_risk: boolean
  risk_reasons: string[]
  readback: string
  person_readback: string // new person read-back ("సుజాత, రాజు భార్య. సరేనా?")
  prompt: string
  risk_text: string
  extractor: string // 'rules' | 'llm'
  fallback?: string // 'llm_failed': the LLM failed and the rules answered
}

export interface ParseContext {
  fields?: Fields
  beneficiary_id?: number
  expect?: string
  candidates?: number[] // namesakes on the chooser
}

export interface VisitedItem {
  visit_id: number
  beneficiary_id: number
  name_native: string
  name_latin: string
  relation_type: RelationType
  relation_name: string
  relation_name_native: string | null
  /** Server-built, in the requested language ("लक्ष्मी", "सुरेश की पत्नी"); absent in old phone copies. */
  name_display?: string
  relation_display?: string
  village: string
  high_risk: boolean
  risk_reasons: string[]
  confirmed: boolean
  /** Unconfirmed only: the read-back, to hear again and confirm. */
  readback?: string
}

export interface NewPersonBody {
  name_native: string
  name_latin?: string
  relation_type?: RelationType
  relation_name?: string
  relation_name_native?: string | null
  category?: 'pregnant' | 'mother' | 'child' | 'other'
  pregnancy_month?: number | null
}

export interface SaveVisitResult {
  high_risk: boolean
  risk_reasons: string[]
  due_created: string | null
  /** Registers this one spoken visit filled (anc, medicines, high_risk, due_list, incentive, person…). */
  registers_updated?: string[]
  /** A name she taught the app with this visit (her personal dictionary), if any. */
  learned?: string | null
  /** True when this was a resend of a visit the server already had. */
  duplicate?: boolean
}

export interface LearnedName {
  heard: string
  beneficiary_id: number
  name_native: string
  name_latin: string
  created_at: string
}

export interface VisitRecord {
  id: number
  visit_date: string
  visit_type: string
  language: string
  transcript: string
  pregnancy_month: number | null
  bp_sys: number | null
  bp_dia: number | null
  weight_kg: number | null
  medicines: Medicine[]
  danger_signs: string[]
  next_visit_date: string | null
  notes: string
  high_risk: boolean
  risk_reasons: string[]
  confirmed: boolean
}

export interface BeneficiaryRecord {
  id: number
  name_native: string
  name_latin: string
  relation_type: RelationType
  relation_name: string
  relation_name_native: string | null
  /** Server-built, in the requested language ("लक्ष्मी", "सुरेश की पत्नी"); absent in old phone copies. */
  name_display?: string
  relation_display?: string
  village: string
  age: number | null
  category: string
  pregnancy_month_at_registration: number | null
  registered_on: string
  high_risk: boolean
  risk_reasons: string[]
}

/** One row of the People list (GET /api/beneficiaries). */
export interface PersonRow extends BeneficiaryRecord {
  last_visit: string | null
  pregnancy_month: number | null
  next_due: string | null
  next_due_kind: string | null
}

export interface PersonDetail {
  beneficiary: BeneficiaryRecord
  visits: VisitRecord[]
  due_items: { id: number; due_date: string; kind: string; source: string }[]
}

// ---- Ask (POST /api/ask) ----

export interface AskResult {
  /** 'question': any other question about her register (the LLM with a key, else rules). */
  intent: 'ask_today' | 'ask_tomorrow' | 'ask_incentive' | 'question' | 'advice' | 'unclear'
  day: 'today' | 'tomorrow' | null
  date: string | null
  answer_text: string
  answered_by?: 'llm' | 'rules'
  items: DueItem[]
  /** The people the answer is about (tap to open). Missing in answers saved before 29 Nov. */
  people?: PersonRow[]
  claim?: Claim
}

// ---- Monthly incentive claim (GET /api/incentive; sample rates) ----

export interface ClaimLine {
  code: string
  label: string
  rate: number
  per: 'visit' | 'person_month'
  count: number
  amount: number
  visit_ids: number[]
}

export interface Claim {
  month: string
  lines: ClaimLine[]
  total: number
  visits_counted: number
  unconfirmed: number
  note: string
}

// ---- ANM dashboard (English; keep in sync with backend/app/routes/anm.py) ----

export interface AnmVisit {
  visit_id: number
  visit_date: string
  beneficiary_id: number
  name_native: string
  name_latin: string
  relation: string
  village: string
  visit_type: string
  pregnancy_month: number | null
  bp_sys: number | null
  bp_dia: number | null
  weight_kg: number | null
  medicines: Medicine[]
  danger_signs: string[]
  next_visit_date: string | null
  high_risk: boolean
  risk_reasons: string[]
  confirmed: boolean
  language: string
  extractor: string
  notes: string
}

export interface HighRiskRow {
  beneficiary_id: number
  name_native: string
  name_latin: string
  relation: string
  village: string
  category: string
  risk_reasons: string[]
  last_visit_date: string | null
  last_bp: string | null
  last_visit_high_risk: boolean
  next_due: string | null
  referral?: ReferralRow | null
}

/** GET /api/anm/summary: the dashboard overview. */
export interface DueBoardItem {
  beneficiary_id: number
  name_native: string
  name_latin: string
  relation: string
  village: string
  kind: string
  due_date: string
  high_risk: boolean
}
export interface AnmSummary {
  date: string
  totals: { visits: number; high_risk_people: number; unconfirmed: number; due_today: number; overdue: number; people: number }
  per_day: { date: string; visits: number; high_risk: number }[]
  risk_reasons: { code: string; count: number }[]
  due: { overdue: DueBoardItem[]; today: DueBoardItem[]; tomorrow: DueBoardItem[] }
  villages: { village: string; people: number; high_risk: number; visits_30d: number }[]
  ashas: { name: string; village: string; phc: string; languages: string[]; visits_total: number; visits_7d: number; unconfirmed: number; last_visit: string | null; claim_month: string; claim_total: number }[]
  referrals?: { open: number; median_reply_minutes: number | null }
}

export interface AnmFilters {
  high_risk?: boolean
  from?: string
  to?: string
}

/** GET /api/beneficiaries/search?q= */
export interface PeopleSearch {
  q: string
  ids: number[] // best first
  results: { id: number; score: number; match: 'name' | 'relation' }[]
}
