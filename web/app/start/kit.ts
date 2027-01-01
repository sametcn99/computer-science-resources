import { kitVersion } from '../tools/worker-url'
import { workerIds } from '../tools/registry'
import { enabled } from '../discovery/features'
const scope = '/start'
export const prefix = 'csbuddy-start-kit-'
export async function registration() {
  const found = await navigator.serviceWorker.getRegistration(scope)
  return found?.scope === new URL(scope, location.origin).href ? found : undefined
}
export async function install() {
  const previous = await registration()
  // Eviction leaves the worker in control. Unregistering and then registering
  // the same URL can revive it without running install. Alternate two stable
  // script URLs so the browser performs an atomic install, even on a second
  // eviction or an immediate reinstall after removal in this tab.
  const active = previous?.active ?? navigator.serviceWorker.controller
  const repair =
    active && !(await installed()) && !new URL(active.scriptURL).searchParams.has('repair')
  const reg = await navigator.serviceWorker.register(
    '/start-worker.js?v=' + kitVersion + (repair ? '&repair' : ''),
    {
      scope,
      updateViaCache: 'none'
    }
  )
  const worker = reg.installing ?? reg.waiting ?? reg.active
  if (!worker) throw Error()
  if (worker.state !== 'activated')
    await new Promise<void>((resolve, reject) => {
      const id = window.setTimeout(() => done(false), 45000)
      function done(ok: boolean) {
        clearTimeout(id)
        worker?.removeEventListener('statechange', check)
        if (ok) resolve()
        else reject(Error())
      }
      function check() {
        if (worker?.state === 'activated') done(true)
        else if (worker?.state === 'redundant') done(false)
      }
      worker.addEventListener('statechange', check)
      check()
    })
  if (!(await installed())) throw Error()
}
export async function installed() {
  if (!(await registration())?.active) return false
  for (const name of await caches.keys()) {
    if (name !== prefix + kitVersion) continue
    const files = await (await caches.open(name)).keys()
    const found = new Set(files.map((r) => new URL(r.url).pathname))
    const needed = [
      'offline.html',
      'offline.js',
      'offline.css',
      ...(enabled('tools') ? workerIds.map((id) => id + '.js') : [])
    ]
    if (needed.every((f) => found.has('/start-kit/' + f))) return true
  }
  return false
}

// Only refresh a kit that the reader already opted into. The offline shell
// itself stays on the worker version it was installed with until it reconnects.
export async function refreshInstalledKit() {
  if (
    !kitVersion ||
    !enabled('offline-start') ||
    !enabled('workspace') ||
    !enabled('start') ||
    !('serviceWorker' in navigator) ||
    !(await registration())?.active
  )
    return false
  if (!(await installed())) await install()
  return true
}
