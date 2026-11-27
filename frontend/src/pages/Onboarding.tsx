// First run (CLAUDE.md 5 and 11.1), voice-guided: welcome → her languages (up
// to 3, in order) → a mic check that teaches hold-to-talk → name and village
// (spoken or typed) → one practice visit. The orb speaks each step's line in her
// language; a replay button repeats it. Skippable to the seeded sample profile.
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Profile } from '../api/types'
import Footer from '../components/Footer'
import { ArrowIcon, BackIcon } from '../components/icons'
import AboutStep from '../components/onboarding/AboutStep'
import LanguagesStep from '../components/onboarding/LanguagesStep'
import MicStep from '../components/onboarding/MicStep'
import PracticeStep, { PRACTICE_SAID_KEY } from '../components/onboarding/PracticeStep'
import StepHead from '../components/onboarding/StepHead'
import Welcome from '../components/onboarding/Welcome'
import Button from '../components/ui/Button'
import { isLang, LANG_NAMES, SUPPORTED, tr } from '../i18n'
import { useMorphNavigate } from '../lib/navigate'
import { COACH_KEY } from '../components/Coach'
import { useSpeak } from '../voice/useSpeak'

export const ONBOARDED_KEY = 'bol-register.onboarded'

export function isOnboarded(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDED_KEY) === '1'
  } catch {
    return true // storage blocked: never trap her on this screen
  }
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

/** The browser's language if we support it, else Telugu (the primary demo). */
function guessLang(): string {
  const code = (navigator.language || '').slice(0, 2)
  return isLang(code) ? code : 'te'
}

type Step = 0 | 1 | 2 | 3 | 4
const LAST: Step = 4

export default function Onboarding({ profile, onSaved }: { profile: Profile | null; onSaved: () => void }) {
  const navigate = useMorphNavigate()
  const voice = useSpeak()
  const [step, setStep] = useState<Step>(0)
  const [langs, setLangs] = useState<string[]>(() => profile?.languages.filter((l) => SUPPORTED.includes(l as never)) ?? [])
  const [name, setName] = useState(profile?.name ?? '')
  const [village, setVillage] = useState(profile?.village ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const lang = langs[0] ?? guessLang()
  const t = (k: string, v?: Record<string, string | number>) => tr(lang, k, v)

  // What the orb says on each step (the same words as on screen).
  const lines: Record<Step, string> = {
    0: '',
    1: `${t('ob_langs')} ${t('ob_langs_hint')}`,
    2: `${t('ob_mic_title')}. ${t('ob_mic_hint')}`,
    3: `${t('ob_you_title')}. ${t('ob_name')}, ${t('ob_village')}.`,
    4: `${t('ob_practice_title')}. ${t('ob_practice_hint')}`,
  }
  const say = () => void voice.speak(lines[step], lang)

  // Speak each step as it opens (after the first tap, so audio is allowed).
  useEffect(() => {
    if (step > 0) say()
    return () => voice.stop()
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (code: string) => {
    const on = langs.includes(code)
    if (!on && langs.length >= 3) return
    setLangs((xs) => (on ? xs.filter((x) => x !== code) : [...xs, code]))
    if (!on) void voice.speak(LANG_NAMES[code], code)
  }

  const skip = () => {
    voice.stop()
    store(ONBOARDED_KEY, '1')
    navigate('/app')
  }

  const save = async () => {
    setBusy(true)
    setError(false)
    try {
      await api.saveProfile({ name: name.trim(), languages: langs, village: village.trim() })
      store(ONBOARDED_KEY, '1')
      store(COACH_KEY, 'pending') // show the three Today hints once, after the practice run
      onSaved()
      setStep(4)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const practice = (said?: string) => {
    voice.stop()
    try {
      if (said) window.sessionStorage.setItem(PRACTICE_SAID_KEY, said)
    } catch {
      /* the sample sentence is used instead */
    }
    navigate('/app?practice=1')
  }

  const head = (id: string, title: string, hint?: string) => (
    <StepHead id={id} title={title} hint={hint} speaking={voice.speaking} onReplay={say} replayLabel={t('ob_replay')} />
  )

  return (
    <div className="flex min-h-dvh flex-col bg-paper" lang={lang}>
      <header className="mx-auto flex w-full max-w-md items-center gap-3 px-5 pb-2" style={{ paddingTop: 'max(16px, env(safe-area-inset-top, 0px))' }}>
        {step > 0 && step < LAST ? (
          <button type="button" onClick={() => setStep((s) => (s - 1) as Step)} aria-label={t('ob_back')} className="press -ml-2 grid h-12 w-12 place-items-center rounded-full hover:bg-sunk">
            <BackIcon className="h-5 w-5" />
          </button>
        ) : (
          <span className="font-display text-[22px] leading-none text-ink">Bol-Register</span>
        )}
        {step > 0 && (
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={LAST} aria-valuenow={step} aria-label={`${step} / ${LAST}`}>
            <div className="h-full origin-left rounded-full bg-ink transition-transform duration-500" style={{ transform: `scaleX(${step / LAST})` }} />
          </div>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-6 pt-4">
        {step === 0 && <Welcome lang={lang} onStart={() => setStep(1)} />}

        {step === 1 && (
          <section aria-labelledby="ob-langs">
            {head('ob-langs', t('ob_langs'), t('ob_langs_hint'))}
            <LanguagesStep langs={langs} onToggle={toggle} label={t('ob_langs')} />
            <Button size="lg" className="mt-7 w-full" disabled={!langs.length} onClick={() => setStep(2)} iconEnd={<ArrowIcon className="h-5 w-5" />} data-testid="ob-next">
              {t('ob_next')}
            </Button>
          </section>
        )}

        {step === 2 && (
          <section aria-labelledby="ob-mic-title">
            {head('ob-mic-title', t('ob_mic_title'), t('ob_mic_hint'))}
            <MicStep lang={lang} onHeard={() => undefined} />
            <Button size="lg" className="mt-8 w-full" onClick={() => setStep(3)} iconEnd={<ArrowIcon className="h-5 w-5" />} data-testid="ob-mic-next">
              {t('ob_next')}
            </Button>
          </section>
        )}

        {step === 3 && (
          <form
            aria-labelledby="ob-you"
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
          >
            {head('ob-you', t('ob_you_title'))}
            <AboutStep lang={lang} name={name} village={village} setName={setName} setVillage={setVillage} />
            {error && <p className="mt-4 rounded-2xl border border-wait-line bg-wait-bg p-3.5 text-wait" role="alert">{t('network_error')}</p>}
            <Button type="submit" size="lg" className="mt-8 w-full" disabled={busy || !name.trim() || !village.trim()} iconEnd={!busy && <ArrowIcon className="h-5 w-5" />} data-testid="ob-save">
              {busy ? t('ob_saving') : t('ob_next')}
            </Button>
          </form>
        )}

        {step === 4 && (
          <section aria-labelledby="ob-practice">
            {head('ob-practice', t('ob_practice_title'), t('ob_practice_hint'))}
            <PracticeStep lang={lang} onGo={practice} />
          </section>
        )}

        {step < LAST && (
          <button type="button" onClick={skip} className="mt-6 min-h-12 w-full text-small text-mute underline-offset-4 hover:underline" data-testid="ob-skip">
            {t('ob_skip')}
          </button>
        )}
      </main>
      <Footer />
    </div>
  )
}
