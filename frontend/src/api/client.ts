// Small typed fetch wrapper. All API calls go through here.
import type {
  ReferralOutcome, ReferralRow,
  AnmFilters, AnmVisit, AskResult, HighRiskRow, BeneficiaryRecord, Health, NewPersonBody, ParseContext, ParseResult, PersonDetail, Profile, SaveVisitResult, TodayResponse, Fields, PersonRow, AnmSummary, Claim, LearnedName, PeopleSearch, PairResult } from './types'
import { localProfile, mergeProfile } from '../lib/profile'

export class ApiError extends Error {
  status: number
  detail: unknown
  constructor(status: number, message: string, detail?: unknown) {
    super(message)
    this.status = status
    this.detail = detail
  }
}

/** Event fired (and error detail) when a write needs the human check first. */
export const HUMAN_REQUIRED = 'human_check_required'

// No call may hang: a slow or dead server ends as a network failure (kept on
// the phone, sent later). The server's own Sarvam calls time out at 15 s.
const TIMEOUT_MS = 20000

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...init,
    headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
  })
  if (!res.ok) {
    let body: { detail?: unknown; error?: unknown } | undefined
    try {
      body = await res.json()
    } catch {
      body = undefined
    }
    if (res.status === 403 && body?.error === HUMAN_REQUIRED) {
      // The human-check cookie is missing or expired: App sends her to the check.
      window.dispatchEvent(new Event(HUMAN_REQUIRED))
      throw new ApiError(403, HUMAN_REQUIRED, HUMAN_REQUIRED)
    }
    throw new ApiError(res.status, `${path} → ${res.status}`, body?.detail)
  }
  return (await res.json()) as T
}

/**
 * Reads the ASHA needs at a doorstep with no signal (due list, profile, people):
 * the last good answer is kept on the phone and shown when the network is down.
 * Only these lists are kept; transcripts and the offline queue live in voice/pending.ts.
 */
async function withPhoneCopy<T>(key: string, load: () => Promise<T>): Promise<T> {
  const slot = `bol-register.copy.${key}`
  try {
    const data = await load()
    try {
      localStorage.setItem(slot, JSON.stringify(data))
    } catch {
      /* storage full or blocked: still return fresh data */
    }
    return data
  } catch (err) {
    const raw = isNetworkError(err) ? localStorage.getItem(slot) : null
    if (raw) return JSON.parse(raw) as T
    throw err
  }
}

const serverProfile = () => withPhoneCopy('profile', () => request<Profile>('/api/profile'))

const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) })

export interface SaveVisitBody {
  beneficiary_id: number
  language: string
  transcript: string
  stt_provider: string
  extractor: string
  visit_type: string | null
  fields: Fields
  confirmed: boolean
  heard_name?: string
  /** Made once per save: a resend after a lost reply returns the first save, never a second visit. */
  client_id?: string
}

/** A random id for one save (crypto.randomUUID needs HTTPS; getRandomValues works on a LAN address too). */
export function newClientId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
}

export const api = {
  health: () => request<Health>('/api/health'),
  /** Her profile: this browser's own (lib/profile.ts) over the server's sample ASHA. */
  profile: async (): Promise<Profile> => {
    const local = localProfile()
    try {
      return mergeProfile(await serverProfile(), local)!
    } catch (err) {
      if (local) return mergeProfile(null, local)!
      throw err
    }
  },
  /** The seeded sample ASHA and PHC as the server has them (the ANM dashboard). */
  serverProfile: () => serverProfile(),
  // `lang`: names and relations come back spelled for her (name_display, relation_display).
  // The phone copy is kept per language, so an offline copy never shows another script.
  today: (date?: string, lang = 'te') =>
    date
      ? request<TodayResponse>(`/api/today?date=${date}&lang=${lang}`)
      : withPhoneCopy(`today.${lang}`, () => request<TodayResponse>(`/api/today?lang=${lang}`)),
  parse: (transcript: string, language: string, languages: string[], context?: ParseContext) =>
    post<ParseResult>('/api/parse', { transcript, language, languages, context }),
  saveVisit: (body: SaveVisitBody) => post<SaveVisitResult>('/api/visits', body),
  /** Move a due house: not at home (tomorrow) or a day she picks. */
  moveDue: (id: number, body: { not_home?: boolean; due_date?: string }) =>
    request<{ due_id: number; due_date: string }>(`/api/due/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  /** "Lakshmi not at home": her earliest open due visit moves. 404 no_due if nothing is due. */
  movePersonDue: (personId: number, body: { not_home?: boolean; due_date?: string }) =>
    post<{ due_id: number; due_date: string }>(`/api/due/person/${personId}`, body),
  /** An amber (not confirmed) visit, heard again and confirmed with "yes". */
  confirmVisit: (id: number) => request<{ changed: string[] }>(`/api/visits/${id}`, { method: 'PATCH', body: JSON.stringify({ confirmed: true }) }),
  people: (lang = 'te') => withPhoneCopy(`people.${lang}`, () => request<PersonRow[]>(`/api/beneficiaries?lang=${lang}`)),
  /** Sound-alike search across scripts and learned names ("laxmi", "लक्ष्मी" → both Lakshmis), best first. */
  searchPeople: (q: string) => request<PeopleSearch>(`/api/beneficiaries/search?q=${encodeURIComponent(q)}`),
  person: (id: number, lang = 'te') => request<PersonDetail>(`/api/beneficiaries/${id}?lang=${lang}`),
  createPerson: (body: NewPersonBody) => post<BeneficiaryRecord>('/api/beneficiaries', body),
  ask: (transcript: string, language: string, languages: string[]) =>
    post<AskResult>('/api/ask', { transcript, language, languages }),
  anmVisits: (f: AnmFilters) => request<AnmVisit[]>(`/api/anm/visits${anmQuery(f)}`),
  highRisk: () => request<HighRiskRow[]>('/api/anm/high-risk'),
  anmSummary: () => request<AnmSummary>('/api/anm/summary'),
  /** The ANM's reply to a referral: one fixed outcome + an optional short note. */
  answerReferral: (id: number, outcome: ReferralOutcome, note = '') =>
    request<ReferralRow>(`/api/anm/referrals/${id}`, { method: 'PATCH', body: JSON.stringify({ outcome, note }) }),
  referralHeard: (id: number) => post<ReferralRow>(`/api/referrals/${id}/heard`, {}),
  dictionary: () => request<LearnedName[]>('/api/dictionary'),
  incentive: (month?: string) => request<Claim>(month ? `/api/incentive?month=${month}` : '/api/incentive'),
  resetDemo: () => post<{ status: string }>('/api/demo/reset', {}),
  /** One-time code + QR that opens this browser's sample register on a phone. */
  pair: () => post<PairResult>('/api/pair', {}),
  pairStatus: (token: string) => request<{ valid: boolean }>(`/api/pair/${encodeURIComponent(token)}/status`),
  joinPair: (token: string) => post<{ joined: boolean }>(`/api/pair/${encodeURIComponent(token)}/join`, {}),
  leavePair: () => post<{ left: boolean }>('/api/pair/leave', {}),
  humanStatus: () => request<{ required: boolean; verified: boolean }>('/api/human/status'),
  humanVerify: (payload: string) => post<{ verified: boolean }>('/api/human/verify', { payload }),
}

/** ?high_risk=true&from=...&to=... for the ANM table and the CSV link. */
export function anmQuery(f: AnmFilters): string {
  const q = new URLSearchParams()
  if (f.high_risk) q.set('high_risk', 'true')
  if (f.from) q.set('from', f.from)
  if (f.to) q.set('to', f.to)
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** True when the request never reached a working server (offline, timeout,
 * or the host's proxy saying the app is down). A 500 from our own code is not
 * a network problem: retrying it later would only repeat it. */
export function isNetworkError(err: unknown): boolean {
  // A missing human check is treated like being offline: keep what she said,
  // show it as waiting, and send it once she has passed the check.
  return !(err instanceof ApiError) || [502, 503, 504].includes(err.status) || err.detail === HUMAN_REQUIRED
}

/** The message for a failure that is not the network: the register is full, too long, or our own bug. */
export function errorKey(err: unknown): 'register_full' | 'too_long' | 'server_error' {
  if (!(err instanceof ApiError)) return 'server_error'
  if ((err.detail as { error?: string } | undefined)?.error === 'register_full') return 'register_full'
  return err.status === 422 || err.status === 413 ? 'too_long' : 'server_error'
}
