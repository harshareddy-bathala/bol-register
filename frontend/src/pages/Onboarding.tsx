// First run (CLAUDE.md 5 and 11.1): pick up to 3 languages in order (main first),
// name and village, then one practice run. Skippable to the seeded sample profile.
// The screen switches to her first language as soon as she picks it.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import Footer from '../components/Footer'
import { LANG_NAMES, SUPPORTED, tr } from '../i18n'
import { PRACTICE } from '../samples'

export const ONBOARDED_KEY = 'bol-register.onboarded'

export function isOnboarded(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDED_KEY) === '1'
  } catch {
    return true // storage blocked: never trap her on this screen
  }
}

function markOnboarded() {
  try {
    window.localStorage.setItem(ONBOARDED_KEY, '1')
  } catch {
    /* ignore */
  }
}

export default function Onboarding({ profile, onSaved }: { profile: Profile | null; onSaved: () => void }) {
  const navigate = useNavigate()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [langs, setLangs] = useState<string[]>(() => profile?.languages.filter((l) => SUPPORTED.includes(l as never)) ?? [])
  const [name, setName] = useState(profile?.name ?? '')
  const [village, setVillage] = useState(profile?.village ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const lang = langs[0] ?? 'te'
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)

  const toggle = (code: string) =>
    setLangs((xs) => (xs.includes(code) ? xs.filter((x) => x !== code) : xs.length < 3 ? [...xs, code] : xs))

  const skip = () => {
    markOnboarded()
    navigate('/')
  }

  const save = async () => {
    setBusy(true)
    setError(false)
    try {
      await api.saveProfile({ name: name.trim(), languages: langs, village: village.trim() })
      markOnboarded()
      onSaved()
      setStep(3)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const field = 'mt-1 min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg focus:border-teal-600 focus:outline-none'
  const primary = 'min-h-14 flex-1 rounded-2xl bg-teal-700 px-4 text-lg font-bold text-white disabled:opacity-40'
  const secondary = 'min-h-14 rounded-2xl border-2 border-slate-300 px-4 text-lg text-slate-700'

  return (
    <div className="flex min-h-dvh flex-col bg-slate-100">
      <header className="bg-teal-700 px-4 py-4 text-white">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <h1 className="text-xl font-bold">{t('ob_title')}</h1>
          <span className="text-sm text-teal-100" aria-label={`${step} / 3`}>{step} / 3</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-5">
        {step === 1 && (
          <section aria-labelledby="ob-langs">
            <h2 id="ob-langs" className="text-2xl font-bold text-slate-900">{t('ob_langs')}</h2>
            <p className="mt-1 text-slate-600">{t('ob_langs_hint')}</p>
            <div className="mt-4 grid grid-cols-2 gap-3" role="group" aria-label={t('ob_langs')}>
              {SUPPORTED.map((code) => {
                const rank = langs.indexOf(code)
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggle(code)}
                    aria-pressed={rank >= 0}
                    data-testid={`lang-${code}`}
                    className={`relative min-h-20 rounded-2xl border-2 p-3 text-2xl font-bold ${
                      rank >= 0 ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  >
                    {LANG_NAMES[code]}
                    {rank >= 0 && (
                      <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-teal-700 px-1 text-sm text-white">
                        {rank + 1}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <div className="mt-6 flex gap-3">
              <button type="button" className={primary} disabled={!langs.length} onClick={() => setStep(2)} data-testid="ob-next">
                {t('ob_next')} →
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
          >
            <label className="block text-lg font-semibold text-slate-800">
              {t('ob_name')}
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" data-testid="ob-name" />
            </label>
            <label className="mt-4 block text-lg font-semibold text-slate-800">
              {t('ob_village')}
              <input className={field} value={village} onChange={(e) => setVillage(e.target.value)} required maxLength={80} data-testid="ob-village" />
            </label>
            {error && <p className="mt-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-amber-900" role="alert">{t('network_error')}</p>}
            <div className="mt-6 flex gap-3">
              <button type="button" className={secondary} onClick={() => setStep(1)}>← {t('ob_back')}</button>
              <button type="submit" className={primary} disabled={busy || !name.trim() || !village.trim()} data-testid="ob-save">
                {busy ? t('ob_saving') : `${t('ob_next')} →`}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <section aria-labelledby="ob-practice">
            <h2 id="ob-practice" className="text-2xl font-bold text-slate-900">{t('ob_practice_title')}</h2>
            <p className="mt-1 text-slate-600">{t('ob_practice_hint')}</p>
            <blockquote className="mt-4 rounded-2xl border-2 border-teal-600 bg-white p-4 text-xl leading-relaxed text-slate-900" lang={lang}>
              “{PRACTICE[lang] ?? PRACTICE.en}”
            </blockquote>
            <div className="mt-6 flex gap-3">
              <button type="button" className={primary} onClick={() => navigate('/?practice=1')} data-testid="ob-practice">
                {t('ob_practice_btn')}
              </button>
            </div>
          </section>
        )}

        {step < 3 && (
          <button type="button" onClick={skip} className="mt-6 min-h-12 w-full text-base text-slate-600 underline" data-testid="ob-skip">
            {t('ob_skip')}
          </button>
        )}
      </main>
      <Footer />
    </div>
  )
}
