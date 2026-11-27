// Small typed fetch wrapper. All API calls go through here.
import type { Health, Profile, TodayResponse } from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new ApiError(res.status, `${path} → ${res.status}`)
  return (await res.json()) as T
}

export const api = {
  health: () => getJson<Health>('/api/health'),
  profile: () => getJson<Profile>('/api/profile'),
  today: (date?: string) => getJson<TodayResponse>(date ? `/api/today?date=${date}` : '/api/today'),
}
