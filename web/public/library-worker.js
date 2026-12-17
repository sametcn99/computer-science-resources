// Only the read-only viewer is cached. Authored pages, feeds and user
// data always stay out of Cache Storage.
const namePrefix = 'csbuddy-viewer-'
const cacheName = namePrefix + '1'
const viewer = '/offline-library.html'
const script = '/offline-library.js'
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll([viewer, script]))
      .then(() => self.skipWaiting())
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(namePrefix) && name !== cacheName) await caches.delete(name)
      }
      await self.clients.claim()
    })()
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate' && url.pathname === '/profile') {
    event.respondWith(
      fetch(request).catch(
        async () => (await (await caches.open(cacheName)).match(viewer)) ?? Response.error()
      )
    )
  } else if (url.pathname === script) {
    event.respondWith(
      caches.open(cacheName).then(async (cache) => (await cache.match(script)) ?? fetch(request))
    )
  }
})
