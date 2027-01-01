import { useEffect, useState } from 'react'
import { chip, muted } from './ui'
import { workerIds } from '../tools/registry'
import { enabled } from '../discovery/features'
const scope = '/start'
const prefix = 'csbuddy-start-kit-'
async function registration() {
  const found = await navigator.serviceWorker.getRegistration(scope)
  return found?.scope === new URL(scope, location.origin).href ? found : undefined
}
async function install() {
  const previous = await registration()
  // Eviction leaves the worker in control. Unregistering and then registering
  // the same URL can revive it without running install. Alternate two stable
  // script URLs so the browser performs an atomic install, even on a second
  // eviction or an immediate reinstall after removal in this tab.
  const active = previous?.active ?? navigator.serviceWorker.controller
  const repair = active && !(await installed()) && !new URL(active.scriptURL).search
  const reg = await navigator.serviceWorker.register(
    repair ? '/start-worker.js?repair' : '/start-worker.js',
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
async function installed() {
  if (!(await registration())?.active) return false
  for (const name of await caches.keys()) {
    if (!name.startsWith(prefix)) continue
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
export default function Offline() {
  const [status, set] = useState('Checking offline support…')
  const [busy, wait] = useState(true)
  const [active, enable] = useState(false)
  const supported =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    window.isSecureContext &&
    'caches' in window
  useEffect(() => {
    if (!supported) {
      set('Offline Start is unavailable in this browser.')
      return
    }
    installed()
      .then((ok) => {
        enable(ok)
        set(ok ? 'Ready for offline use.' : 'Offline Start is off.')
      })
      .catch(() => set('Browser storage is unavailable.'))
      .finally(() => wait(false))
  }, [supported])
  async function change(remove: boolean) {
    wait(true)
    set(remove ? 'Removing offline files…' : 'Caching the Start kit…')
    try {
      if (remove) {
        await (await registration())?.unregister()
        for (const key of await caches.keys()) if (key.startsWith(prefix)) await caches.delete(key)
        await caches.delete('csbuddy-tool-engines')
        enable(false)
        set('Offline Start removed. Settings and library preserved.')
      } else {
        await install()
        enable(true)
        set('Ready for offline use.')
      }
    } catch {
      set('Could not update offline files. Check your connection and browser storage.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="grid gap-3 mt-5">
      <h3 className="font-semibold">Offline Start</h3>
      <p className={muted}>
        Keep a lightweight Start page{enabled('learning') ? ', original lessons' : ''}
        {enabled('tools') ? ' and local tools' : ''} on this device.{' '}
        {enabled('tools') && 'Advanced tools have separate optional engine downloads. '}
        Saved links remain in browser storage. Publisher pages, RSS and live trends still need a
        connection.
      </p>
      <p role="status">{status}</p>
      <button type="button" className={chip} disabled={busy} onClick={() => change(active)}>
        {active ? 'Remove offline files' : 'Enable offline Start'}
      </button>
    </div>
  )
}
