// Small typed fetch wrapper. All API calls go through here.
import type {
  AnmFilters, AnmVisit, AskResult, HighRiskRow, BeneficiaryRecord, Health, NewPersonBody, ParseContext, ParseResult, PersonDetail, Profile, SaveVisitResult, TodayResponse, Fields,
} from './types'

export class ApiError extends Error {
  status: number
  detail: unknown
  constructor(status: number, message: string, detail?: unknown) {
    super(message)
    this.status = status
    this.detail = detail
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
  })
  if (!res.ok) {
    let detail: unknown
    try {
      detail = (await res.json())?.detail
    } catch {
      detail = undefined
    }
    throw new ApiError(res.status, `${path} → ${res.status}`, detail)
  }
  return (await res.json()) as T
}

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
}

export const api = {
  health: () => request<Health>('/api/health'),
  profile: () => request<Profile>('/api/profile'),
  saveProfile: (body: { name: string; languages: string[]; village: string }) =>
    request<Profile>('/api/profile', { method: 'PUT', body: JSON.stringify(body) }),
  today: (date?: string) => request<TodayResponse>(date ? `/api/today?date=${date}` : '/api/today'),
  parse: (transcript: string, language: string, languages: string[], context?: ParseContext) =>
    post<ParseResult>('/api/parse', { transcript, language, languages, context }),
  saveVisit: (body: SaveVisitBody) => post<SaveVisitResult>('/api/visits', body),
  person: (id: number) => request<PersonDetail>(`/api/beneficiaries/${id}`),
  createPerson: (body: NewPersonBody) => post<BeneficiaryRecord>('/api/beneficiaries', body),
  ask: (transcript: string, language: string, languages: string[]) =>
    post<AskResult>('/api/ask', { transcript, language, languages }),
  anmVisits: (f: AnmFilters) => request<AnmVisit[]>(`/api/anm/visits${anmQuery(f)}`),
  highRisk: () => request<HighRiskRow[]>('/api/anm/high-risk'),
  resetDemo: () => post<{ status: string }>('/api/demo/reset', {}),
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
  return !(err instanceof ApiError) || err.status >= 500
}
