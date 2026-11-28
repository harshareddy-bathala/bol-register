// Tiny i18n: all UI strings live in <code>.json (te, hi, en, ta, kn, ml). Adding a
// language means adding one JSON file here (plus parser lexicons on the server).
import { createContext, useContext, type ReactNode } from 'react'
import en from './en.json'
import hi from './hi.json'
import kn from './kn.json'
import ml from './ml.json'
import ta from './ta.json'
import te from './te.json'

export type Lang = 'te' | 'hi' | 'en' | 'ta' | 'kn' | 'ml'
type Dict = Record<string, unknown>

const DICTS: Record<Lang, Dict> = { te, hi, en, ta, kn, ml }
export const SUPPORTED: Lang[] = ['te', 'ta', 'kn', 'ml', 'hi', 'en']

/** Unicode block of each language's script, to pick native vs Latin spellings. */
export const SCRIPT: Record<string, RegExp> = {
  te: /[\u0C00-\u0C7F]/, hi: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/,
}

export function isLang(x: string | undefined): x is Lang {
  return !!x && (SUPPORTED as string[]).includes(x)
}

function lookup(dict: Dict, key: string): string | undefined {
  let cur: unknown = dict
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object') cur = (cur as Dict)[part]
    else return undefined
  }
  return typeof cur === 'string' ? cur : undefined
}

/** The language whose script most of `text` is written in, if it is one of `langs`. */
export function scriptLang(text: string, langs: string[]): string | null {
  let best: string | null = null
  let bestN = 0
  for (const l of langs) {
    const re = SCRIPT[l]
    if (!re) continue
    const n = [...text].filter((ch) => re.test(ch)).length
    if (n > bestN) [best, bestN] = [l, n]
  }
  return bestN >= 3 ? best : null
}

/** Language names in their own script (for pickers and "Try in తెలుగు?"). */
export const LANG_NAMES: Record<string, string> = {
  te: 'తెలుగు', hi: 'हिंदी', en: 'English', ta: 'தமிழ்', kn: 'ಕನ್ನಡ', ml: 'മലയാളം',
  mr: 'मराठी', bn: 'বাংলা', gu: 'ગુજરાતી', pa: 'ਪੰਜਾਬੀ', or: 'ଓଡ଼ିଆ',
}

/** Translate `key` (dot path), filling {placeholders}. Falls back to English, then the key. */
export function translate(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  return tr(lang, key, vars)
}

/** Like translate() but for any language code; unknown languages use English. */
export function tr(lang: string, key: string, vars: Record<string, string | number> = {}): string {
  const dict = isLang(lang) ? DICTS[lang] : DICTS.en
  const raw = lookup(dict, key) ?? lookup(DICTS.en, key) ?? key
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`))
}

/** The same fixed message in another language: finds which key `text` is in `from`
 * and returns that key in `to`. Null when `text` is not one fixed string (e.g. a
 * read-back built on the server). Used for the small gloss under a message that is
 * in her spoken language while the screen is in another. */
export function retranslate(text: string, from: string, to: string): string | null {
  if (!isLang(from) || from === to || !text) return null
  // Server prompts end with "." / "।" where the i18n string has none.
  const bare = (s: string) => s.trim().replace(/[\s.।?!]+$/u, '')
  const want = bare(text)
  const walk = (node: unknown, path: string): string | null => {
    if (typeof node === 'string') return bare(node) === want ? path : null
    if (!node || typeof node !== 'object') return null
    for (const [k, v] of Object.entries(node as Dict)) {
      const hit = walk(v, path ? `${path}.${k}` : k)
      if (hit) return hit
    }
    return null
  }
  const key = walk(DICTS[from], '')
  return key ? tr(to, key) : null
}

const LangContext = createContext<Lang>('te')

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>
}

export function useT() {
  const lang = useContext(LangContext)
  return {
    lang,
    t: (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars),
  }
}
