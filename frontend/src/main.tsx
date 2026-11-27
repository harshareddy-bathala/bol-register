import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Bundled Indic fonts: no external font requests (works offline / weak signal).
import '@fontsource/noto-sans-telugu/400.css'
import '@fontsource/noto-sans-telugu/700.css'
import '@fontsource/noto-sans-devanagari/400.css'
import '@fontsource/noto-sans-devanagari/700.css'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
