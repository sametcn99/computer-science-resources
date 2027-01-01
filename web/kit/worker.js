// The build prefixes this script with the asset list and its content version.
const assets = Object.keys(integrity)
const query = '?v=' + version
const prefix = 'csbuddy-start-kit-'
const name = prefix + version
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      if (assets.length) {
        const cache = await caches.open(name)
        try {
          await cache.addAll(
            assets.map(
              (path) =>
                new Request(path + query, {
                  cache: 'reload',
                  credentials: 'omit',
                  redirect: 'error',
                  integrity: integrity[path]
                })
            )
          )
        } catch (error) {
          // Keep the last working version available when the new install fails.
          if (!(await cache.match('/start-kit/offline.html' + query))) await caches.delete(name)
          throw error
        }
      }
      await self.skipWaiting()
    })()
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key)
      if (assets.length) await self.clients.claim()
      else await self.registration.unregister()
    })()
  )
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (!assets.length || url.origin !== self.location.origin || request.method !== 'GET') return
  if (url.pathname === '/start' && request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(
        async () =>
          (await caches.match('/start-kit/offline.html' + query, { cacheName: name })) ??
          Response.error()
      )
    )
  } else if (url.pathname.startsWith('/start-engines/') && !url.search) {
    event.respondWith(
      caches.match(request, { cacheName: 'csbuddy-tool-engines' }).then((r) => r ?? fetch(request))
    )
  } else if (assets.includes(url.pathname) && (!url.search || url.search === query)) {
    event.respondWith(
      caches.match(url.pathname + query, { cacheName: name }).then((res) => res ?? fetch(request))
    )
  }
})
