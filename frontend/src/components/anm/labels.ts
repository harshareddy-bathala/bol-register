// English labels for the ANM dashboard. Stored codes (IFA, bp_high, swelling)
// are rendered from the English UI dictionary; nothing is machine-translated.
import type { Medicine } from '../../api/types'
import { tr } from '../../i18n'

export const en = (key: string) => tr('en', key)

export const medsText = (meds: Medicine[]) =>
  meds.map((m) => `${en(`meds.${m.name}`)}${m.quantity ? ` ×${m.quantity}` : ''}${m.given ? '' : ' (not given)'}`).join(', ')

export const signsText = (signs: string[]) => signs.map((s) => en(`risk.${s}`)).join(', ')

export function dateText(iso: string | null): string {
  if (!iso) return ''
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}
