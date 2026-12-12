import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import { api, HUMAN_REQUIRED } from './api/client'
import { checkUrl, markVerified } from './api/human'
import type { Profile } from './api/types'
import { useFetch } from './api/useFetch'
import RequireHuman from './components/RequireHuman'
import RouteBoundary from './components/RouteBoundary'
import { isLang, LangProvider } from './i18n'
import { isOnboarded, PAIR_EXPIRED_KEY } from './lib/firstRun'
import { localProfile, mergeProfile, PROFILE_EVENT } from './lib/profile'
import Today from './pages/Today'

// The landing page and the ANM dashboard are their own chunks, so an ASHA's
// phone only downloads the app she uses.
const Landing = lazy(() => import('./pages/Landing'))
// Today is the screen she opens all day; the rest of the app loads on first use.
const Onboarding = lazy(() => import('./pages/Onboarding'))
const Ask = lazy(() => import('./pages/Ask'))
const People = lazy(() => import('./pages/People'))
const Person = lazy(() => import('./pages/Person'))
const Anm = lazy(() => import('./pages/Anm'))
const AnmRegisterPrint = lazy(() => import('./pages/AnmRegisterPrint'))
const Join = lazy(() => import('./pages/Join'))

/** While a page's chunk loads: the same breathing orb as the first paint (styles in index.html). */
function Splash() {
  return (
    <div className="splash" role="status" aria-label="Bol-Register">
      <div className="splash-orb" aria-hidden><i /><i /></div>
      <span className="splash-name" aria-hidden>Bol-Register</span>
    </div>
  )
}

/** First run goes to onboarding; checked when the route renders, so "skip" takes effect at once. */
function Home({ profile }: { profile: Profile | null }) {
  if (isOnboarded()) return <Today profile={profile} />
  // A used/expired pairing QR on a new phone: remember it past onboarding so Today can say so.
  if (window.location.search.includes('pair=expired')) {
    try {
      window.sessionStorage.setItem(PAIR_EXPIRED_KEY, '1')
    } catch {
      /* shown only if it arrives on Today directly */
    }
  }
  return <Navigate to="/app/welcome" replace />
}

/** Every ASHA screen, not only Today, sends a browser with no profile (and no skip) to onboarding. */
function FirstRun({ children }: { children: React.ReactNode }) {
  return isOnboarded() ? <>{children}</> : <Navigate to="/app/welcome" replace />
}

/** A write was refused for a missing human check: go through the check and come back. */
function HumanRedirect() {
  const navigate = useNavigate()
  const loc = useLocation()
  useEffect(() => {
    const go = () => {
      markVerified(false)
      if (loc.pathname !== '/') navigate(checkUrl(loc.pathname + loc.search))
    }
    window.addEventListener(HUMAN_REQUIRED, go)
    return () => window.removeEventListener(HUMAN_REQUIRED, go)
  }, [navigate, loc])
  return null
}

function OldPerson() {
  const { id } = useParams()
  return <Navigate to={`/app/person/${id}`} replace />
}

const gate = (el: React.ReactNode) => <RequireHuman>{el}</RequireHuman>

// The ASHA's main language (first in her profile) drives every app string.
export default function App() {
  const { data: fetched, reload } = useFetch(api.profile)
  // This browser's own profile (name, village, languages) is read on every render, so a
  // change saved a moment ago (onboarding, the Me sheet) applies before the refetch lands:
  // the practice run right after onboarding uses her new language, not the old one.
  const profile = fetched ? mergeProfile(fetched, localProfile()) : null
  // Languages changed in the Me sheet: the whole app switches at once, no reload.
  useEffect(() => {
    window.addEventListener(PROFILE_EVENT, reload)
    return () => window.removeEventListener(PROFILE_EVENT, reload)
  }, [reload])
  // This browser's own profile is known at once, so her language shows before the fetch.
  const own = profile ?? mergeProfile(null)
  const main = own?.ui ?? own?.languages[0]
  const lang = isLang(main) ? main : 'te'

  return (
    <LangProvider lang={lang}>
      <BrowserRouter>
        <HumanRedirect />
        <RouteBoundary>
        <Suspense fallback={<Splash />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/app" element={gate(<Home profile={profile} />)} />
            <Route path="/app/welcome" element={gate(<Onboarding onSaved={reload} />)} />
            <Route path="/app/join/:token" element={gate(<Join />)} />
            <Route path="/app/ask" element={gate(<FirstRun><Ask profile={profile} /></FirstRun>)} />
            <Route path="/app/people" element={gate(<FirstRun><People /></FirstRun>)} />
            <Route path="/app/person/:id" element={gate(<FirstRun><Person /></FirstRun>)} />
            <Route path="/anm" element={gate(<Anm />)} />
            <Route path="/anm/register/:id" element={gate(<AnmRegisterPrint />)} />
            {/* Old paths (before the landing page) */}
            <Route path="/ask" element={<Navigate to="/app/ask" replace />} />
            <Route path="/welcome" element={<Navigate to="/app/welcome" replace />} />
            <Route path="/person/:id" element={<OldPerson />} />
            {/* A mistyped link stays in the part of the app it was for. */}
            <Route path="/app/*" element={<Navigate to="/app" replace />} />
            <Route path="/anm/*" element={<Navigate to="/anm" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </RouteBoundary>
      </BrowserRouter>
    </LangProvider>
  )
}
