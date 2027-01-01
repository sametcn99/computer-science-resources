'use client'
import { useEffect, useSyncExternalStore } from 'react'
import { feature } from '../metrics/client'
import { enabled } from './features'
import { activity, validVisit } from './visits'

const visitKey = 'csbuddy-visit'
const memory = new Map<string, string>()
const eventName = 'csbuddy:device'
const prefix = 'csbuddy-'
type DeviceOption = 'stories' | 'hide-personal' | 'random-key' | 'discovery-counts' | 'tool-counts'
export function readOption(name: DeviceOption, fallback = '') {
  const key = prefix + name
  if (memory.has(key)) return memory.get(key)!
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}
export function countAction(
  name:
    | 'discovery_result_open'
    | 'queue_done'
    | 'random_open'
    | Extract<import('../metrics/schema').Action, `start_${string}`>
) {
  if (readOption('discovery-counts') === '1') feature(name)
}
function write(key: string, value: string) {
  let stored = true
  try {
    localStorage.setItem(key, value)
    memory.delete(key)
  } catch {
    stored = false
    memory.set(key, value)
  }
  window.dispatchEvent(new Event(eventName))
  return stored
}
export function setOption(name: DeviceOption, value: string) {
  return write(prefix + name, value)
}
function subscribe(receive: () => void) {
  window.addEventListener('storage', receive)
  window.addEventListener(eventName, receive)
  return () => {
    window.removeEventListener('storage', receive)
    window.removeEventListener(eventName, receive)
  }
}
export function useDeviceOption(name: DeviceOption, fallback = '', initial = fallback) {
  return useSyncExternalStore(
    subscribe,
    () => readOption(name, fallback),
    () => initial
  )
}
export function publicStart(hidden = readOption('hide-personal')) {
  return (
    typeof location !== 'undefined' &&
    location.pathname === '/start' &&
    (hidden === '1' || (enabled('workspace') && !enabled('personalization')))
  )
}
// Start keeps last opened, marked read and queue completion independent.
export function autoReadOnOpen() {
  return location.pathname !== '/start' || (!enabled('workspace') && !publicStart())
}
function readVisit() {
  if (!enabled('visits')) return 'off'
  if (memory.has(visitKey)) return memory.get(visitKey)!
  try {
    return localStorage.getItem(visitKey) ?? ''
  } catch {
    return ''
  }
}
function parsed(value: string) {
  try {
    const input: unknown = JSON.parse(value)
    return validVisit(input) ? input : undefined
  } catch {
    return undefined
  }
}
export function useVisit() {
  const raw = useSyncExternalStore(subscribe, readVisit, () => '')
  // The layout tracker can enter in-memory mode before this section hydrates.
  // Its initial markup must still agree with the server's empty snapshot.
  const temporary = useSyncExternalStore(
    subscribe,
    () => memory.has(visitKey),
    () => false
  )
  return { off: raw === 'off', visit: parsed(raw), temporary }
}
function locked(run: () => void) {
  try {
    if (navigator.locks) {
      void navigator.locks.request(visitKey, run).catch(run)
      return
    }
  } catch {
    /* Some private contexts disallow locks. */
  }
  run()
}
export function resetVisit(off = false) {
  // Update the controlled checkbox immediately. Deferred activity writers
  // re-read this value under their lock and respect a reset or opt-out.
  write(visitKey, off ? 'off' : JSON.stringify(activity(undefined, Date.now())))
}
export function VisitTracker() {
  useEffect(() => {
    if (!enabled('visits')) return
    let lastEvent = 0
    let pending = 0
    let timer: number | undefined
    function record() {
      const at = pending
      if (!at) return
      pending = 0
      clearTimeout(timer)
      timer = undefined
      lastEvent = at
      locked(() => {
        const raw = readVisit()
        if (raw === 'off') return
        const prior = parsed(raw)
        // Another foreground tab may already have recorded a later interaction.
        if (prior && prior.last > at && prior.last <= Date.now()) return
        const next = JSON.stringify(activity(prior, at))
        if (next !== raw) write(visitKey, next)
      })
    }
    function interact() {
      if (document.visibilityState !== 'visible') return
      pending = Date.now()
      if (pending < lastEvent || pending - lastEvent >= 5000) record()
      else timer ??= window.setTimeout(record, 5000 - (pending - lastEvent))
    }
    function visible() {
      if (document.hidden) record()
      else interact()
    }
    interact()
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('pageshow', interact)
    window.addEventListener('pagehide', record)
    window.addEventListener('pointerdown', interact)
    window.addEventListener('keydown', interact)
    window.addEventListener('scroll', interact, { passive: true })
    return () => {
      record()
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('pageshow', interact)
      window.removeEventListener('pagehide', record)
      window.removeEventListener('pointerdown', interact)
      window.removeEventListener('keydown', interact)
      window.removeEventListener('scroll', interact)
    }
  }, [])
  return null
}

export function VisitSettings() {
  const { off, temporary } = useVisit()
  if (!enabled('visits')) return null
  return (
    <>
      <label>
        Remember visits on this device
        <input type="checkbox" checked={!off} onChange={(e) => resetVisit(!e.target.checked)} />
      </label>
      {!off && (
        <div className="flex flex-wrap justify-between gap-2 items-center text-sm">
          <span className="text-(--soft)">
            New visit after 30 minutes away.{temporary ? ' Session only.' : ''}
          </span>
          <button
            type="button"
            className="min-h-9 text-(--mint-11) hover:underline"
            onClick={() => resetVisit()}
          >
            Reset visit times
          </button>
        </div>
      )}
    </>
  )
}
