const key = 'farar-1.19.3'
// Keep this list equal to the assets shipped by the GitHub Pages and relay builds.
// A failed download rejects install, so the previous cache stays active.
const assets = [
  './',
  './index.html',
  './app.js',
  './errors.js',
  './style.css',
  './icon.svg',
  './city.webp',
  './sunrise.jpg',
  './samples.bin',
  './people.webp',
  './title.woff2',
  './text.woff2',
  './app.webmanifest',
]
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) => c.addAll(assets.map((url) => new Request(url, { cache: 'reload' }))))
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
    fetch(e.request)
      .then((resp) => {
        if (resp.ok && resp.type === 'basic' && !resp.redirected) {
          const clone = resp.clone()
          caches.open(key).then((c) => c.put(e.request, clone))
        }
        return resp
      })
      .catch(() => caches.match(e.request).then((r) => r || Response.error())),
  )
})
