// First run (CLAUDE.md 5 and 11.1), voice-guided: welcome → her languages (up
// to 3, in order) → a mic check that teaches hold-to-talk → name and village
// (spoken or typed) → one practice visit. The orb speaks each step's line in her
// language; a replay button repeats it. Skippable to the seeded sample profile.
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import Footer from '../components/Footer'
import { ArrowIcon, BackIcon } from '../components/icons'
import AboutStep from '../components/onboarding/AboutStep'
import LanguagesStep from '../components/onboarding/LanguagesStep'
import MicStep from '../components/onboarding/MicStep'
import PracticeStep from '../components/onboarding/PracticeStep'
import { ONBOARDED_KEY, PRACTICE_SAID_KEY } from '../lib/firstRun'
import { clearLocalProfile, localProfile, saveLocalProfile } from '../lib/profile'
import StepHead from '../components/onboarding/StepHead'
import Welcome from '../components/onboarding/Welcome'
import Button from '../components/ui/Button'
import { isLang, LangProvider, LANG_NAMES, SUPPORTED, tr } from '../i18n'
import { useMorphNavigate } from '../lib/navigate'
import { COACH_KEY } from '../components/Coach'
import { useSpeak } from '../voice/useSpeak'

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

/** The visitor's first browser language that we support, else English. */
function guessLang(): string {
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language || '']
  for (const tag of tags) {
    const code = tag.toLowerCase().split('-')[0]
    if (isLang(code)) return code
  }
  return 'en'
}

type Step = 0 | 1 | 2 | 3 | 4
const LAST: Step = 4

export default function Onboarding({ onSaved }: { onSaved: () => void }) {
  const navigate = useMorphNavigate()
  const voice = useSpeak()
  // Starts from this browser's own profile (when she reruns it from "Me"), never
  // from the shared sample ASHA: a first run has nothing ticked.
  const [mine] = useState(localProfile)
  const [guess] = useState(guessLang)
  const [step, setStep] = useState<Step>(0)
  const [langs, setLangs] = useState<string[]>(() => mine?.languages.filter((l) => SUPPORTED.includes(l as never)) ?? [])
  const [name, setName] = useState(mine?.name ?? '')
  const [village, setVillage] = useState(mine?.village ?? '')
  // Until she picks a language the screen is in the browser's language, with a
  // one-tap switch to English for visitors who cannot read it.
  const [uiLang, setUiLang] = useState(guess)
  const lang = langs[0] ?? uiLang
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
    // A 4th pick replaces her 3rd, so a tap is never ignored.
    setLangs((xs) => (on ? xs.filter((x) => x !== code) : [...xs.slice(0, 2), code]))
    if (!on) void voice.speak(LANG_NAMES[code], code)
  }

  // A first run starts with the language she is reading ticked (one tap to change).
  const start = () => {
    if (!langs.length) setLangs([uiLang])
    setStep(1)
  }

  // "Use the sample ASHA": her name, village and data from the server, but in the
  // language this visitor is reading (a Hindi browser skips into a Hindi app, not Telugu).
  const [skipping, setSkipping] = useState(false)
  const skip = async () => {
    if (skipping) return
    setSkipping(true)
    voice.stop()
    const sample = await api.serverProfile().catch(() => null)
    const server = sample?.languages?.length ? sample.languages : ['te', 'hi', 'en']
    const languages = [lang, ...server.filter((l) => l !== lang)].slice(0, 3)
    if (sample && languages.join() === server.join()) clearLocalProfile() // exactly the sample ASHA
    else saveLocalProfile({ name: sample?.name ?? '', village: sample?.village ?? '', languages })
    store(ONBOARDED_KEY, '1')
    onSaved()
    navigate('/app')
  }

  // Saved in this browser only, so friends sharing the demo link never overwrite each other.
  const save = () => {
    saveLocalProfile({ name: name.trim(), languages: langs, village: village.trim() })
    store(ONBOARDED_KEY, '1')
    store(COACH_KEY, 'pending') // show the three Today hints once, after the practice run
    onSaved()
    setStep(4)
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
        {step === 0 && <span className="flex-1" />}
        {step <= 1 && !langs.length && guess !== 'en' && (
          <button
            type="button"
            onClick={() => setUiLang((l) => (l === 'en' ? guess : 'en'))}
            lang={uiLang === 'en' ? guess : 'en'}
            className="press min-h-12 shrink-0 rounded-full border border-line-strong px-4 text-small font-medium text-ink hover:bg-sunk"
            data-testid="ob-ui-lang"
          >
            {LANG_NAMES[uiLang === 'en' ? guess : 'en']}
          </button>
        )}
        {step > 0 && (
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={LAST} aria-valuenow={step} aria-label={`${step} / ${LAST}`}>
            <div className="h-full origin-left rounded-full bg-ink transition-transform duration-500" style={{ transform: `scaleX(${step / LAST})` }} />
          </div>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-6 pt-4">
        {step === 0 && <Welcome lang={lang} onStart={start} />}

        {step === 1 && (
          <section aria-labelledby="ob-langs">
            {head('ob-langs', t('ob_langs'), t('ob_langs_hint'))}
            <LanguagesStep langs={langs} onToggle={toggle} label={t('ob_langs')} first={uiLang} />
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
              save()
            }}
          >
            {head('ob-you', t('ob_you_title'))}
            <AboutStep lang={lang} name={name} village={village} setName={setName} setVillage={setVillage} />
            <Button type="submit" size="lg" className="mt-8 w-full" disabled={!name.trim() || !village.trim()} iconEnd={<ArrowIcon className="h-5 w-5" />} data-testid="ob-save">
              {t('ob_next')}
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
          <button type="button" onClick={() => void skip()} disabled={skipping} className="mt-6 min-h-12 w-full text-small text-mute underline-offset-4 hover:underline" data-testid="ob-skip">
            {t('ob_skip')}
          </button>
        )}
      </main>
      {/* The footer speaks the language on screen, not the saved profile's. */}
      <LangProvider lang={isLang(lang) ? lang : 'en'}>
        <Footer />
      </LangProvider>
    </div>
  )
}
