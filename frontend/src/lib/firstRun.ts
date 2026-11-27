// First-run flags, kept out of the onboarding chunk so Today and the router can
// read them without downloading onboarding.
export const ONBOARDED_KEY = 'bol-register.onboarded'
/** Her own words from the practice step, handed to Today once. */
export const PRACTICE_SAID_KEY = 'bol-register.practice-said'

export function isOnboarded(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDED_KEY) === '1'
  } catch {
    return true // storage blocked: never trap her on onboarding
  }
}
