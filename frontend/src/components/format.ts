// Display helpers for card values, in the UI language.
import type { Fields } from '../api/types'
import { SCRIPT, tr } from '../i18n'

export function formatDate(iso: string, lang: string, withWeekday = false): string {
  const locale = lang === 'en' ? 'en-IN' : `${lang}-IN`
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', ...(withWeekday ? { weekday: 'long' } : {}) }
  return new Date(`${iso}T00:00:00`).toLocaleDateString(locale, opts)
}

export function relationText(lang: string, type: string | undefined, latin?: string, native?: string | null): string {
  if (!type || !latin) return ''
  const name = native && SCRIPT[lang]?.test(native) ? native : latin
  return tr(lang, `relation.${type}`, { name })
}

/** The name in her script if it is stored in it, else Latin; plus the other spelling (or ''). */
export function nameIn(lang: string, native: string, latin: string): [string, string] {
  if (native && SCRIPT[lang]?.test(native)) return [native, native !== latin ? latin : '']
  if (lang === 'en' || !SCRIPT[lang]) return [latin || native, native !== latin ? native : '']
  return [latin || native, '']  // another Indian script she may not read: Latin only
}

/** One line per field: [field key, display text]. */
export function fieldLines(fields: Fields, lang: string): [string, string][] {
  const out: [string, string][] = []
  const month = fields.pregnancy_month?.value
  if (month != null) out.push(['pregnancy_month', tr(lang, 'months_n', { n: month })])
  const bp = fields.bp?.value
  if (bp) out.push(['bp', bp.dia != null ? `${bp.sys}/${bp.dia}` : `${bp.sys}/?`])
  const w = fields.weight_kg?.value
  if (w != null) out.push(['weight_kg', tr(lang, 'weight_v', { v: w })])
  const hb = fields.hb?.value
  if (hb != null) out.push(['hb', String(hb)])
  const meds = fields.medicines?.value
  if (meds?.length) {
    const text = meds
      .map((m) => `${tr(lang, `meds.${m.name}`)}${m.quantity ? ` ×${m.quantity}` : ''} — ${tr(lang, m.given ? 'given' : 'not_given')}`)
      .join(', ')
    out.push(['medicines', text])
  }
  const signs = fields.danger_signs?.value
  if (signs?.length) out.push(['danger_signs', signs.map((s) => tr(lang, `risk.${s}`)).join(', ')])
  const next = fields.next_visit_date?.value
  if (next) out.push(['next_visit_date', formatDate(next, lang, true)])
  return out
}

/** A label without its leading emoji (the UI draws a line icon instead). */
export function plain(label: string): string {
  return label.replace(/^[\p{Extended_Pictographic}✔✖️\s]+/u, '')
}
