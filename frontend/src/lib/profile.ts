// Her profile (name, village, languages) is kept per browser, so everyone who
// opens the shared demo link gets their own. The server only holds the seeded
// sample ASHA (and the PHC name), used when this browser has no profile yet.
import type { Profile } from '../api/types'

const KEY = 'bol-register.profile'

export interface LocalProfile {
  name: string
  village: string
  languages: string[]
  /** UI language when it is not her first language (she skipped while reading English). */
  ui?: string
}

export function localProfile(): LocalProfile | null {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<LocalProfile>
    if (!p || !Array.isArray(p.languages) || !p.languages.length) return null
    return {
      name: String(p.name ?? ''), village: String(p.village ?? ''), languages: p.languages.map(String),
      ...(typeof p.ui === 'string' ? { ui: p.ui } : {}),
    }
  } catch {
    return null // storage blocked or bad JSON: use the sample ASHA
  }
}

/** Fired after her profile changes in this browser; App reloads it (UI and voice language). */
export const PROFILE_EVENT = 'bol-register:profile'

export function saveLocalProfile(p: LocalProfile): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* storage blocked: the profile lasts for this page only */
  }
  window.dispatchEvent(new Event(PROFILE_EVENT))
}

/** "Use the sample ASHA": forget this browser's own profile. */
export function clearLocalProfile(): void {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/** The server's sample profile with this browser's own name, village and languages on top. */
export function mergeProfile(server: Profile | null, local: LocalProfile | null = localProfile()): Profile | null {
  if (!local) return server
  return { id: server?.id ?? 0, phc: server?.phc ?? '', ...local }
}
