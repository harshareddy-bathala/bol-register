// First run (CLAUDE.md 5 and 11.1): pick up to 3 languages in order (main first),
// name and village, then one practice run. Skippable to the seeded sample profile.
// The screen switches to her first language as soon as she picks it.
import { Rise } from 'cube-motion/react'
import { useState } from 'react'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import Footer from '../components/Footer'
import { ArrowIcon, BackIcon } from '../components/icons'
import Orb from '../components/motion/Orb'
import { useMorphNavigate } from '../lib/navigate'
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
  const navigate = useMorphNavigate()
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
    navigate('/app')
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

  const field =
    'mt-2 min-h-14 w-full rounded-2xl border border-line-strong bg-surface px-4 text-[17px] text-ink outline-none placeholder:text-mute focus:border-ink'
  const primary =
    'press flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[17px] font-semibold text-paper disabled:opacity-35'
  const secondary = 'press flex min-h-14 items-center gap-2 rounded-full border border-line-strong px-5 text-[17px] text-ink'

  return (
    <div className="flex min-h-dvh flex-col bg-paper" lang={lang}>
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-5 pb-2 pt-5" style={{ paddingTop: 'max(20px, env(safe-area-inset-top, 0px))' }}>
        <h1 className="font-display text-[22px] leading-none text-ink">{t('ob_title')}</h1>
        <div className="flex items-center gap-1.5" role="img" aria-label={`${step} / 3`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`h-1.5 rounded-full transition-all duration-300 ${n <= step ? 'w-6 bg-ink' : 'w-3 bg-line-strong'}`} />
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-5 pb-6 pt-4">
        {step === 1 && (
          <Rise as="section" key="s1" aria-labelledby="ob-langs">
            <Orb state="rest" size={56} />
            <h2 id="ob-langs" className="font-display mt-5 text-[32px] leading-[1.1] text-ink">{t('ob_langs')}</h2>
            <p className="mt-2 text-[15px] text-ink-2">{t('ob_langs_hint')}</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5" role="group" aria-label={t('ob_langs')}>
              {SUPPORTED.map((code) => {
                const rank = langs.indexOf(code)
                const on = rank >= 0
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggle(code)}
                    aria-pressed={on}
                    data-testid={`lang-${code}`}
                    lang={code}
                    className={`press relative flex min-h-[84px] flex-col justify-end rounded-[20px] border p-4 text-left ${
                      on ? 'border-ink bg-ink text-paper' : 'border-line bg-surface text-ink hover:border-line-strong'
                    }`}
                  >
                    <span className="text-[24px] font-semibold leading-none">{LANG_NAMES[code]}</span>
                    {on && (
                      <span className="nums absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-paper text-[13px] font-semibold text-ink">
                        {rank + 1}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <div className="mt-7 flex gap-3">
              <button type="button" className={primary} disabled={!langs.length} onClick={() => setStep(2)} data-testid="ob-next">
                {t('ob_next')} <ArrowIcon className="h-5 w-5" />
              </button>
            </div>
          </Rise>
        )}

        {step === 2 && (
          <Rise
            as="form"
            key="s2"
            onSubmit={(e: { preventDefault: () => void }) => {
              e.preventDefault()
              void save()
            }}
          >
            <label className="block text-[15px] font-medium text-ink-2">
              {t('ob_name')}
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" data-testid="ob-name" />
            </label>
            <label className="mt-5 block text-[15px] font-medium text-ink-2">
              {t('ob_village')}
              <input className={field} value={village} onChange={(e) => setVillage(e.target.value)} required maxLength={80} data-testid="ob-village" />
            </label>
            {error && <p className="mt-4 rounded-2xl border border-wait-line bg-wait-bg p-3.5 text-wait" role="alert">{t('network_error')}</p>}
            <div className="mt-7 flex gap-3">
              <button type="button" className={secondary} onClick={() => setStep(1)}>
                <BackIcon className="h-5 w-5" /> {t('ob_back')}
              </button>
              <button type="submit" className={primary} disabled={busy || !name.trim() || !village.trim()} data-testid="ob-save">
                {busy ? t('ob_saving') : t('ob_next')} {!busy && <ArrowIcon className="h-5 w-5" />}
              </button>
            </div>
          </Rise>
        )}

        {step === 3 && (
          <Rise as="section" key="s3" aria-labelledby="ob-practice">
            <Orb state="speaking" size={56} />
            <h2 id="ob-practice" className="font-display mt-5 text-[32px] leading-[1.1] text-ink">{t('ob_practice_title')}</h2>
            <p className="mt-2 text-[15px] text-ink-2">{t('ob_practice_hint')}</p>
            <blockquote className="mt-6 rounded-[24px] border border-line bg-surface p-5 text-[19px] leading-relaxed text-ink" lang={lang}>
              “{PRACTICE[lang] ?? PRACTICE.en}”
            </blockquote>
            <div className="mt-7 flex gap-3">
              <button type="button" className={primary} onClick={() => navigate('/app?practice=1')} data-testid="ob-practice">
                {t('ob_practice_btn')} <ArrowIcon className="h-5 w-5" />
              </button>
            </div>
          </Rise>
        )}

        {step < 3 && (
          <button type="button" onClick={skip} className="mt-6 min-h-12 w-full text-[15px] text-mute underline-offset-4 hover:underline" data-testid="ob-skip">
            {t('ob_skip')}
          </button>
        )}
      </main>
      <Footer />
    </div>
  )
}
