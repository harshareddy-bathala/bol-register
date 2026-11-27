import { BrowserRouter, Route, Routes } from 'react-router'
import { api } from './api/client'
import { useFetch } from './api/useFetch'
import { isLang, LangProvider } from './i18n'
import Anm from './pages/Anm'
import Person from './pages/Person'
import Today from './pages/Today'

// The ASHA's main language (first in her profile) drives every UI string.
export default function App() {
  const { data: profile } = useFetch(api.profile)
  const main = profile?.languages[0]
  const lang = isLang(main) ? main : 'te'

  return (
    <LangProvider lang={lang}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Today profile={profile} />} />
          <Route path="/anm" element={<Anm />} />
          <Route path="/person/:id" element={<Person />} />
          <Route path="*" element={<Today profile={profile} />} />
        </Routes>
      </BrowserRouter>
    </LangProvider>
  )
}
