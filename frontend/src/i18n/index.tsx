// Tiny i18n: all UI strings live in {te,hi,en}.json. Adding a language means
// adding one JSON file here (plus parser lexicons on the server).
import { createContext, useContext, type ReactNode } from 'react'
import en from './en.json'
import hi from './hi.json'
import te from './te.json'

export type Lang = 'te' | 'hi' | 'en'
type Dict = Record<string, unknown>

const DICTS: Record<Lang, Dict> = { te, hi, en }
export const SUPPORTED: Lang[] = ['te', 'hi', 'en']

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
