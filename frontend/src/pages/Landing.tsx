// Landing page (public, English). Both doors into the product (the ASHA app and
// the ANM dashboard) go through the human check first; a visitor who has
// already passed it goes straight in. /?next=/app#verify opens the check.
import { Rise } from 'cube-motion/react'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { humanVerified, safeNext } from '../api/human'
import HumanCheck from '../components/HumanCheck'
import { ArrowIcon } from '../components/icons'
import Closing from '../components/landing/Closing'
import ForAnm from '../components/landing/ForAnm'
import HeroDemo from '../components/landing/HeroDemo'
import LangCycle from '../components/landing/LangCycle'
import Languages from '../components/landing/Languages'
import NavBar from '../components/landing/NavBar'
import Privacy from '../components/landing/Privacy'
import Scenes from '../components/landing/Scenes'
import SiteFooter from '../components/landing/SiteFooter'
import Statement from '../components/landing/Statement'
import Steps from '../components/landing/Steps'
import Button from '../components/ui/Button'
import { LANG_LABEL, visitorDemoLang, type DemoLang } from '../components/landing/demoScript'
import { useT } from '../i18n'
import { useMorphNavigate } from '../lib/navigate'
import { usePauseOffscreen } from '../lib/usePauseOffscreen'
export default function Landing() {
  const { lang } = useT()
  const [params] = useSearchParams()
  const go = useMorphNavigate()
  const [checkFor, setCheckFor] = useState<string | null>(null)
  const [checkLang, setCheckLang] = useState('en')
  // The hero starts in the visitor's language; "How it works" follows it (and her pick).
  const [heroLang, setHeroLang] = useState<DemoLang>(visitorDemoLang)
  const [stepsLang, setStepsLang] = useState<DemoLang>(heroLang)
  usePauseOffscreen()

  // From this English page the check is in English; when the app sent her here
  // (cookie expired), it is in her language.
  const enter = useCallback(
    (to: string, own = false) => {
      void humanVerified().then((ok) => {
        if (ok) return go(to)
        setCheckLang(own && to.startsWith('/app') ? lang : 'en')
        setCheckFor(to)
      })
    },
    [go, lang],
  )

  // Sent here by a guarded screen: /?next=/app/ask#verify
  useEffect(() => {
    if (window.location.hash === '#verify') enter(safeNext(params.get('next')), true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.title = 'Bol-Register — speak the visit'
  }, [])

  return (
    <div className="min-h-dvh bg-paper text-ink" lang="en">
      <div inert={checkFor !== null}>
      <NavBar onApp={() => enter('/app')} onAnm={() => enter('/anm')} />

      <main>
        {/* Hero */}
        <section data-pausable className="mx-auto grid max-w-[1240px] items-center gap-14 overflow-x-clip px-[max(5vw,16px)] pb-20 pt-10 md:pt-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pb-24">
          <Rise targets="children" className="min-w-0">
            <p className="text-small text-ink-2">
              <LangCycle name={LANG_LABEL[heroLang]} />
            </p>
            <h1 className="font-display mt-4 text-hero tracking-[-0.02em]">Speak the visit. The register writes itself.</h1>
            <p className="mt-6 max-w-xl text-lead text-ink-2">
              A voice register for India’s ASHA health workers. She speaks the home visit in her own language. It is saved only when she says yes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 max-sm:[&>button]:w-full">
              <Button size="lg" onClick={() => enter('/app')} iconEnd={<ArrowIcon className="h-5 w-5" />} data-testid="hero-app">
                Open the app
              </Button>
              <Button size="lg" variant="secondary" onClick={() => enter('/anm')} data-testid="hero-anm">
                ANM dashboard
              </Button>
            </div>
            <p className="mt-4 text-caption text-mute">Works with no API keys. Best in Chrome or Edge; sample visits work everywhere.</p>
          </Rise>
          <HeroDemo lang={heroLang} setLang={setHeroLang} onPick={setStepsLang} />
        </section>

        <Statement />
        <Steps lang={stepsLang} />
        <Scenes />
        <ForAnm onOpen={() => enter('/anm')} />
        <Languages />
        <Privacy />
        <Closing onApp={() => enter('/app')} onAnm={() => enter('/anm')} />
      </main>
      <SiteFooter />
      </div>

      <HumanCheck
        open={checkFor !== null}
        lang={checkLang}
        onClose={() => {
          setCheckFor(null)
          if (window.location.hash === '#verify') history.replaceState(null, '', '/')
        }}
        onVerified={() => {
          const to = checkFor ?? '/app'
          setCheckFor(null)
          go(to)
        }}
      />
    </div>
  )
}
