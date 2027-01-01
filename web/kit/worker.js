// The build embeds the small shell so edge-injected HTML never enters the offline kit.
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
          if (!(await cache.match('/start-kit/offline.js' + query))) await caches.delete(name)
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
        () =>
          new Response(shell, {
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Content-Security-Policy':
                "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; form-action 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; script-src-attr 'none'; connect-src 'self'; media-src 'self' blob:",
              'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), usb=(), payment=()',
              'Referrer-Policy': 'no-referrer',
              'X-Content-Type-Options': 'nosniff',
              'X-Frame-Options': 'DENY'
            }
          })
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
