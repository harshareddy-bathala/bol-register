// Landing page (public, English). Both doors into the product (the ASHA app and
// the ANM dashboard) go through the human check first; a visitor who has
// already passed it goes straight in. /?next=/app#verify opens the check.
import { Rise } from 'cube-motion/react'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { humanVerified, safeNext } from '../api/human'
import HumanCheck from '../components/HumanCheck'
import { ArrowIcon } from '../components/icons'
import HeroDemo from '../components/landing/HeroDemo'
import LangCycle from '../components/landing/LangCycle'
import { Closing, Facts, ForAnm, HowItWorks, Languages, Privacy, Recovery, SiteFooter } from '../components/landing/Sections'
import { useT } from '../i18n'
import { useMorphNavigate } from '../lib/navigate'

const NAV = [
  ['#how', 'How it works'],
  ['#anm', 'For ANMs'],
  ['#languages', 'Languages'],
  ['#privacy', 'Privacy'],
]

export default function Landing() {
  const { lang } = useT()
  const [params] = useSearchParams()
  const go = useMorphNavigate()
  const [checkFor, setCheckFor] = useState<string | null>(null)
  const [checkLang, setCheckLang] = useState('en')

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
      <header className="sticky top-0 z-30 border-b border-line bg-paper" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <nav className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-[max(5vw,16px)] py-3" aria-label="Main">
          <a href="/" className="font-display text-[24px] leading-none">Bol-Register</a>
          <ul className="hidden items-center gap-7 text-[14.5px] text-ink-2 md:flex">
            {NAV.map(([href, label]) => (
              <li key={href}>
                <a href={href} className="hover:text-ink">{label}</a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => enter('/anm')} className="press hidden min-h-11 rounded-full px-4 text-[14.5px] font-medium text-ink hover:bg-sunk sm:inline-flex sm:items-center" data-testid="nav-anm">
              ANM dashboard
            </button>
            <button type="button" onClick={() => enter('/app')} className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-[14.5px] font-semibold text-paper" data-testid="nav-app">
              Open the app
            </button>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-[1240px] items-center gap-10 px-[max(5vw,16px)] pb-16 pt-10 md:pt-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14 lg:pb-24">
          <Rise targets="children" className="min-w-0">
            <p className="text-[14.5px] text-ink-2">
              <LangCycle />
            </p>
            <h1 className="font-display mt-4 text-[clamp(46px,8.4vw,104px)] leading-[0.98] tracking-[-0.02em]">
              Speak the visit. The register writes itself.
            </h1>
            <p className="mt-6 max-w-xl text-[18px] leading-relaxed text-ink-2">
              A voice-first register for ASHA workers. She says the home visit in her own language, the app reads it back, and saves it only when she says yes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={() => enter('/app')} className="press inline-flex min-h-14 items-center gap-2 rounded-full bg-ink px-7 text-[17px] font-semibold text-paper" data-testid="hero-app">
                Open the app <ArrowIcon className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => enter('/anm')} className="press inline-flex min-h-14 items-center rounded-full border border-line-strong px-7 text-[17px] font-medium text-ink hover:border-ink" data-testid="hero-anm">
                ANM dashboard
              </button>
            </div>
            <p className="mt-4 text-[13.5px] text-mute">Works with no API keys. Best in Chrome or Edge; sample visits work everywhere.</p>
          </Rise>
          <HeroDemo />
        </section>

        <Facts />
        <HowItWorks />
        <ForAnm onOpen={() => enter('/anm')} />
        <Languages />
        <Recovery />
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
