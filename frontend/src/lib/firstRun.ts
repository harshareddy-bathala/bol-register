// First-run flags, kept out of the onboarding chunk so Today and the router can
// read them without downloading onboarding.
import { localProfile } from './profile'

/** Old flag (before profiles were per browser); kept only so old e2e/init scripts stay harmless. */
export const ONBOARDED_KEY = 'bol-register.onboarded'
/** Set when she taps "Skip" (uses the sample ASHA without a profile of her own). */
export const SKIPPED_KEY = 'bol-register.skipped'
/** Her own words from the practice step, handed to Today once. */
export const PRACTICE_SAID_KEY = 'bol-register.practice-said'

/** Onboarded = this browser has its own profile, or she chose to skip. The old
 * `onboarded` flag alone no longer counts: a browser from before per-browser
 * profiles has it set but never chose her languages. */
export function isOnboarded(): boolean {
  try {
    return localProfile() !== null || window.localStorage.getItem(SKIPPED_KEY) === '1'
  } catch {
    return true // storage blocked: never trap her on onboarding
  }
}

/** sessionStorage flag: this phone opened a used or expired pairing QR (shown once on Today). */
export const PAIR_EXPIRED_KEY = 'bol-register.pair-expired'

/** localStorage flag: this phone joined a laptop's register by QR; the Me sheet offers the way back. */
export const PAIRED_KEY = 'bol-register.paired'
