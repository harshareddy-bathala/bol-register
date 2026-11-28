import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Writes /asset-list.json: every built JS and CSS file. The service worker
 * (public/sw.js) precaches them at install, so screens that load on first use
 * (People, Ask, a person, the ANM dashboard) still open with no signal.
 */
function assetList(): Plugin {
  return {
    name: 'bol-asset-list',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).sort().map((f) => `/${f}`)
      this.emitFile({ type: 'asset', fileName: 'asset-list.json', source: JSON.stringify(files) })
    },
  }
}

// In dev, the API runs separately on :8000 (uvicorn); in Docker FastAPI serves dist/.
export default defineConfig({
  plugins: [react(), tailwindcss(), assetList()],
  server: {
    proxy: { '/api': 'http://localhost:8000' },
  },
})
