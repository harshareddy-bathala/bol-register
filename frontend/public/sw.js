// Bol-Register service worker: the app opens with no signal (weak village networks).
//
// - The app shell (the page and its hashed JS/CSS/fonts) is cached, so the app
//   opens from the home screen offline.
// - The API is NEVER cached or intercepted: health data stays out of the cache,
//   and visits said offline wait in the app's own queue (voice/pending.ts) and
//   are sent when the network is back.
const SHELL = 'bol-shell-v1'
const ASSETS = 'bol-assets-v1'
const PRECACHE = ['/app', '/favicon.svg', '/manifest.json', '/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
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

  // Pages: network first (a new deploy shows at once), the cached shell when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(SHELL).then((c) => c.put('/app', copy))
        }
        return res
      }).catch(() => caches.match('/app')),
    )
    return
  }

  // Small root files (icons, manifest): cache, then network.
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)))
})
