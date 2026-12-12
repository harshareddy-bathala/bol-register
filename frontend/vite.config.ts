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

/**
 * Preloads the two Latin fonts every first screen uses (Geist for text, Instrument
 * Serif for headings), so they load alongside the CSS instead of after the script
 * has drawn the page (~250 ms later). Safe against layout jumps because the
 * fallback faces in index.css are metric-matched (scripts/font_fallbacks.py).
 */
const PRELOAD_FONTS = [/^assets\/geist-latin-wght-normal-.*\.woff2$/, /^assets\/instrument-serif-latin-400-normal-.*\.woff2$/]

function preloadFonts(): Plugin {
  return {
    name: 'bol-preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => PRELOAD_FONTS.some((re) => re.test(f)))
        return files.map((f) => ({
          tag: 'link',
          attrs: { rel: 'preload', href: `/${f}`, as: 'font', type: 'font/woff2', crossorigin: '' },
          injectTo: 'head' as const,
        }))
      },
    },
  }
}

// In dev, the API runs separately on :8000 (uvicorn); in Docker FastAPI serves dist/.
export default defineConfig({
  plugins: [react(), tailwindcss(), assetList(), preloadFonts()],
  server: {
    proxy: { '/api': 'http://localhost:8000' },
  },
})
