// Human check state for this browser session. The server's HttpOnly cookie is
// the truth; this only caches the answer so each screen does not ask again.
import { api } from './client'

let cached: Promise<boolean> | null = null

/** True when no check is needed (verified, or HUMAN_CHECK=off). */
export function humanVerified(): Promise<boolean> {
  cached ??= api
    .humanStatus()
    .then((s) => !s.required || s.verified)
    .catch(() => true) // server unreachable: let the app open (offline queue handles writes)
  return cached
}

export function markVerified(ok: boolean) {
  cached = Promise.resolve(ok)
}

/** Where to go after the check, kept on the landing URL: /?next=/app#verify */
export function checkUrl(next: string): string {
  return `/?next=${encodeURIComponent(next)}#verify`
}

/** Only same-site app paths are allowed as a destination. */
export function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/app'
  return /^\/(app|anm)(\/|$|\?)/.test(raw) ? raw : '/app'
}
