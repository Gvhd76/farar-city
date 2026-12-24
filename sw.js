importScripts('./version.js')

const key = `farar-${self.FARAR_APP_VERSION}`
const assets = [
  './',
  './index.html',
  './app.js',
  './online-api.mjs',
  './api-config.js',
  './version.js',
  './errors.js',
  './style.css',
  './icon.svg',
  './city.webp',
  './people.webp',
  './title.woff2',
  './text.woff2',
  './app.webmanifest',
]

self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
)

self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('farar-') && k !== key).map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  ),
)

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith(
    caches.match(e.request).then((cached) => {
      // Show the saved copy at once, then refresh it in the background.
      const fresh = fetch(e.request)
        .then((resp) => {
          if (resp.ok && resp.type === 'basic' && !resp.redirected) {
            const clone = resp.clone()
            caches.open(key).then((c) => c.put(e.request, clone)).catch(() => {})
          }
          return resp
        })
        .catch(() => cached || Response.error())
      return cached || fresh
    }),
  )
})
