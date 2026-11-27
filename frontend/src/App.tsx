import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { api } from './api/client'
import type { Profile } from './api/types'
import { useFetch } from './api/useFetch'
import { isLang, LangProvider } from './i18n'
import Anm from './pages/Anm'
import AnmRegisterPrint from './pages/AnmRegisterPrint'
import Ask from './pages/Ask'
import Onboarding, { isOnboarded } from './pages/Onboarding'
import Person from './pages/Person'
import Today from './pages/Today'

/** First run goes to onboarding; checked when the route renders, so "skip" takes effect at once. */
function Home({ profile }: { profile: Profile | null }) {
  return isOnboarded() ? <Today profile={profile} /> : <Navigate to="/welcome" replace />
}

// The ASHA's main language (first in her profile) drives every UI string.
export default function App() {
  const { data: profile, reload } = useFetch(api.profile)
  const main = profile?.languages[0]
  const lang = isLang(main) ? main : 'te'

  return (
    <LangProvider lang={lang}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home profile={profile} />} />
          {/* Remount once the profile has loaded, so the form starts from it. */}
          <Route path="/welcome" element={<Onboarding key={profile ? 'loaded' : 'loading'} profile={profile} onSaved={reload} />} />
          <Route path="/ask" element={<Ask profile={profile} />} />
          <Route path="/anm" element={<Anm />} />
          <Route path="/anm/register/:id" element={<AnmRegisterPrint />} />
          <Route path="/person/:id" element={<Person />} />
          <Route path="*" element={<Today profile={profile} />} />
        </Routes>
      </BrowserRouter>
    </LangProvider>
  )
}
