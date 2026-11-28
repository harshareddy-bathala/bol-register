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
import DemoLangChips from '../components/landing/DemoLangChips'
import HeroDemo from '../components/landing/HeroDemo'
import Impact from '../components/landing/Impact'
import TrustRow from '../components/landing/TrustRow'
import Tagline from '../components/landing/Tagline'
import Languages from '../components/landing/Languages'
import NavBar from '../components/landing/NavBar'
import Orb from '../components/motion/Orb'
import Privacy from '../components/landing/Privacy'
import Problem from '../components/landing/Problem'
import RunsOn from '../components/landing/RunsOn'
import Scenes from '../components/landing/Scenes'
import SiteFooter from '../components/landing/SiteFooter'
import Statement from '../components/landing/Statement'
import Steps from '../components/landing/Steps'
import WhoFor from '../components/landing/WhoFor'
import WhyVoice from '../components/landing/WhyVoice'
import Button from '../components/ui/Button'
import type { DemoLang } from '../components/landing/demoScript'
import StickyCta from '../components/landing/StickyCta'
import { useT } from '../i18n'
import { isOnboarded } from '../lib/firstRun'
import { useMorphNavigate } from '../lib/navigate'
import { usePauseOffscreen } from '../lib/usePauseOffscreen'
export default function Landing() {
  const { lang } = useT()
  const [params] = useSearchParams()
  const go = useMorphNavigate()
  const [checkFor, setCheckFor] = useState<string | null>(null)
  const [checkLang, setCheckLang] = useState('en')
  // The page starts in English. The hero phone cycles through every language;
  // the visitor's pick changes the hero and the rest of the page (steps, scenes,
  // languages), which never follow the automatic cycle.
  const [heroLang, setHeroLang] = useState<DemoLang>('en')
  const [pageLang, setPageLang] = useState<DemoLang>('en')
  const [picked, setPicked] = useState(false)
  const [restart, setRestart] = useState(0)
  const choose = (l: DemoLang) => {
    setPicked(true)
    setHeroLang(l)
    setPageLang(l)
    setRestart((n) => n + 1)
  }
  usePauseOffscreen()

  // From this English page the check is in English; when the app sent her here
  // (cookie expired), it is in her language.
  const enter = useCallback(
    (to: string, own = false) => {
      void humanVerified().then((ok) => {
        if (ok) return go(to)
        // Her language only if this browser has actually set one up; a first visit
        // that deep-links to /app gets English like the page.
        setCheckLang(own && to.startsWith('/app') && isOnboarded() ? lang : 'en')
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

  // Show the page once the hero's two Latin fonts are in (bundled, ~50 KB; at most
  // 0.7 s): the headline set in a fallback font and then swapped would jump. The
  // Indic fonts (~630 KB) are not awaited: they only fill the small fixed-size
  // language chips and swap in there. Plain paper for the first 250 ms; only a
  // slower load gets the small orb splash.
  const [fontsIn, setFontsIn] = useState(false)
  const [splash, setSplash] = useState(false)
  useEffect(() => {
    let done = false
    const show = () => {
      if (!done) setFontsIn(true)
      done = true
    }
    const slow = window.setTimeout(() => !done && setSplash(true), 250)
    const cap = window.setTimeout(show, 700)
    const hero = document.fonts
      ? Promise.all([document.fonts.load('400 1em "Instrument Serif"'), document.fonts.load('400 1em "Geist Variable"')])
      : Promise.resolve()
    hero.then(show, show)
    return () => {
      clearTimeout(slow)
      clearTimeout(cap)
    }
  }, [])
  const [stickyOn, setStickyOn] = useState(false)
  // The header slides away once the footer (which has every link) covers the closing screen.
  const [navAway, setNavAway] = useState(false)

  // A reload keeps her place. The browser cannot restore it by itself here: the
  // page draws after the script loads, and sections below the fold start at a
  // placeholder height (.cv-auto). So the position is saved on leave and, on a
  // reload, every section lays out once at its real height before scrolling back.
  useEffect(() => {
    const KEY = 'bol-register.landing-y'
    const save = () => {
      try {
        sessionStorage.setItem(KEY, String(Math.round(window.scrollY)))
      } catch {
        /* private mode: nothing to keep */
      }
    }
    window.addEventListener('pagehide', save)
    return () => window.removeEventListener('pagehide', save)
  }, [])
  useEffect(() => {
    if (!fontsIn) return
    const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
    let y = 0
    try {
      y = Number(sessionStorage.getItem('bol-register.landing-y')) || 0
    } catch {
      /* nothing saved */
    }
    if (nav?.type !== 'reload' || y <= 0 || window.location.hash) return
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    const root = document.documentElement
    root.classList.add('cv-off')
    requestAnimationFrame(() => {
      window.scrollTo(0, y)
      requestAnimationFrame(() => root.classList.remove('cv-off'))
    })
  }, [fontsIn])

  return (
    <>
    {splash && !fontsIn && (
      <div className="fixed inset-0 z-50 grid place-items-center bg-paper" aria-hidden>
        <Orb state="rest" size={64} />
      </div>
    )}
    <div className="min-h-dvh bg-paper text-ink" lang="en" style={fontsIn ? undefined : { visibility: 'hidden' }}>
      <div inert={checkFor !== null}>
      <NavBar onApp={() => enter('/app')} onAnm={() => enter('/anm')} hideAppOnPhone={stickyOn} away={navAway} />

      <main>
        {/* Hero: exactly one screen under the header. Wide screens: words and phone
            side by side, the phone sized to the screen's height. Narrower: the words
            fill the first screen and the phone follows (never cut in half). */}
        <section data-pausable className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)] items-center gap-6 overflow-x-clip px-[max(5vw,16px)] pb-16 md:min-h-[var(--screen)] md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-10 md:py-[min(4svh,32px)] lg:gap-14">
          <Rise targets="children" className="min-w-0 max-md:flex max-md:min-h-[var(--screen)] max-md:flex-col max-md:justify-center max-md:py-8">
            <h1 className="font-display text-hero tracking-[-0.02em] text-balance">Speak the visit. The register writes itself.</h1>
            <Tagline lang={heroLang} show={picked} />
            <p className="mt-6 max-w-xl text-lead text-ink-2">
              A voice register for India’s ASHA health workers.
              <span className="max-sm:hidden"> She speaks the home visit in her own language. It is saved only when she says yes.</span>
            </p>
            <div className="mt-8 flex flex-wrap gap-3 max-sm:mt-6 max-sm:[&>button]:w-full">
              <Button size="lg" onClick={() => enter('/app')} iconEnd={<ArrowIcon className="h-5 w-5" />} data-testid="hero-app">
                Try a visit — 30 s
              </Button>
              <Button size="lg" variant="secondary" onClick={() => enter('/anm')} data-testid="hero-anm">
                See the ANM dashboard
              </Button>
            </div>
            <p className="mt-3 text-caption text-mute">No sign-up · a one-second check first</p>
            <TrustRow />
            {/* Phones: her script before she scrolls (under the phone from 640 px) */}
            <DemoLangChips lang={heroLang} onChoose={choose} className="mt-6" />
          </Rise>
          <HeroDemo
            lang={heroLang}
            setLang={setHeroLang}
            picked={picked}
            restart={restart}
            onChoose={choose}
          />
        </section>

        <Statement />
        <Problem />
        <WhoFor />
        <WhyVoice />
        <Steps lang={pageLang} />
        <Scenes lang={pageLang} />
        <ForAnm onOpen={() => enter('/anm')} />
        <Languages lang={pageLang} onChoose={choose} />
        <RunsOn />
        <Impact />
        <Privacy />
      </main>
      {/* The closing section pins at the bottom of the screen while the footer slides up over it. */}
      <div className="relative bg-surface">
        <Closing onApp={() => enter('/app')} onAnm={() => enter('/anm')} onCovered={setNavAway} />
        <SiteFooter />
      </div>
      <StickyCta onApp={() => enter('/app')} onShow={setStickyOn} />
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
    </>
  )
}
