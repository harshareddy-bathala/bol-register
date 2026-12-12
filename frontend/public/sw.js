// Bol-Register service worker: the app opens with no signal (weak village networks).
//
// - The app shell (the page and its hashed JS/CSS/fonts) is cached, so the app
//   opens from the home screen offline. Every JS/CSS chunk listed in
//   /asset-list.json (written by the build) is precached at install, so screens
//   that load on first use (People, Ask, a person, /anm) also open offline.
// - The API is NEVER cached or intercepted: health data stays out of the cache,
//   and visits said offline wait in the app's own queue (voice/pending.ts) and
//   are sent when the network is back.
const SHELL = 'bol-shell-v2'
const ASSETS = 'bol-assets-v2'
const PRECACHE = ['/app', '/favicon.svg', '/manifest.json', '/icon-192.png']

// Every built chunk; a missing list (dev server) or one failed file never blocks install.
async function precacheAssets() {
  try {
    const res = await fetch('/asset-list.json', { cache: 'no-store' })
    if (!res.ok) return
    const list = await res.json()
    const cache = await caches.open(ASSETS)
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
    await Promise.all(list.filter((url) => !have.has(url)).map((url) => cache.add(url).catch(() => {})))
  } catch {
    /* offline at install: chunks are cached as they are used */
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([caches.open(SHELL).then((c) => c.addAll(PRECACHE)), precacheAssets()]).then(() => self.skipWaiting()),
  )
})

// The page asks again after each load: a new deploy has new chunk names while
// this file stays the same, so install alone would miss them.
self.addEventListener('message', (event) => {
  if (event.data === 'precache') event.waitUntil(precacheAssets())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  // Hashed build files never change: cache first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(ASSETS).then((c) => c.put(req, copy))
        }
        return res
      })),
    )
    return
  }

  // Pages: network first (a new deploy shows at once), the cached shell when offline,
  // or when a weak signal has not answered within 4 s (the network copy still refreshes the cache).
  if (req.mode === 'navigate') {
    const net = fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone()
        caches.open(SHELL).then((c) => c.put('/app', copy))
      }
      return res
    })
    const slow = new Promise((resolve) => setTimeout(resolve, 4000)).then(() => caches.match('/app'))
    event.respondWith(
      Promise.race([net, slow.then((hit) => hit || net)]).catch(() => caches.match('/app')),
    )
    return
  }

  // Small root files (icons, manifest): cache, then network.
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)))
})
