import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Bundled fonts, no external font requests (works offline / on weak signal).
// Each Anek file only loads when its script appears on screen (unicode-range).
import '@fontsource-variable/geist/wght.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource-variable/anek-telugu/wght.css'
import '@fontsource-variable/anek-devanagari/wght.css'
import '@fontsource-variable/anek-tamil/wght.css'
import '@fontsource-variable/anek-kannada/wght.css'
import '@fontsource-variable/anek-malayalam/wght.css'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Offline app shell (public/sw.js): the app opens from the home screen with no
// signal. Production only, so the dev server never serves stale files.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.active?.postMessage('precache')) // every chunk of this build, for offline screens
      .catch(() => {})
  })
}
