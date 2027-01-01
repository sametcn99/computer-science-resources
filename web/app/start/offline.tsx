import { useEffect, useState } from 'react'
import { chip, muted } from './ui'
import { registration, installed, install, prefix } from './kit'
import { enabled } from '../discovery/features'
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
