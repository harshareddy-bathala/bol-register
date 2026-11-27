// Small typed fetch wrapper. All API calls go through here.
import type {
  AnmFilters, AnmVisit, AskResult, HighRiskRow, BeneficiaryRecord, Health, NewPersonBody, ParseContext, ParseResult, PersonDetail, Profile, SaveVisitResult, TodayResponse, Fields, PersonRow, AnmSummary, Claim, LearnedName, PeopleSearch } from './types'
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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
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
  dictionary: () => request<LearnedName[]>('/api/dictionary'),
  incentive: (month?: string) => request<Claim>(month ? `/api/incentive?month=${month}` : '/api/incentive'),
  resetDemo: () => post<{ status: string }>('/api/demo/reset', {}),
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

/** True when the request never reached a working server (offline, timeout, 5xx). */
export function isNetworkError(err: unknown): boolean {
  // A missing human check is treated like being offline: keep what she said,
  // show it as waiting, and send it once she has passed the check.
  return !(err instanceof ApiError) || err.status >= 500 || err.detail === HUMAN_REQUIRED
}
