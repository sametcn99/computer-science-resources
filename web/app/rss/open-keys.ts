import { deliveryId, optedOut } from '../metrics/client'
import { validId } from '../metrics/schema'
import { openWindow } from './open-window'

type Entry = { article: string; key: string; until: number }
const store = 'csbuddy-recent-opens'
let memory: Entry[] = []

// Use one lock for the bounded list, including the first visit in parallel tabs.
// Never hold it over the network or wait for it before following a link.
function access(article: string, confirm?: { key: string; until: number }) {
  if (optedOut()) return
  const now = Date.now()
  let entries = memory
  try {
    const raw = localStorage.getItem(store)
    const saved = raw ? JSON.parse(raw) : []
    if (!storageFailed && Array.isArray(saved)) entries = saved
  } catch {
    // Storage can be unavailable in restricted browsing contexts.
  }
  entries = entries.filter(
    (e) =>
      e &&
      typeof e.article === 'string' &&
      typeof e.key === 'string' &&
      validId(e.key) &&
      Number.isFinite(e.until) &&
      e.until > now &&
      e.until <= now + openWindow
  )
  const existing = entries.find((e) => e.article === article)
  if (confirm) {
    if (existing?.key !== confirm.key) return
    existing.until = confirm.until
  } else if (existing) return existing.key
  else {
    const key = deliveryId()
    if (!key) return
    entries.unshift({ article, key, until: now + openWindow })
  }
  memory = entries.slice(0, 256)
  try {
    localStorage.setItem(store, JSON.stringify(memory))
  } catch {
    // A quota error can leave an older list readable. Retain the page copy.
    storageFailed = true
  }
  return existing?.key ?? memory[0]?.key
}

let storageFailed = false
export async function openKey(article: string, confirm?: { key: string; until: number }) {
  if (optedOut()) return
  try {
    if (navigator.locks) return await navigator.locks.request(store, () => access(article, confirm))
  } catch {
    // Some sandboxed contexts disallow Web Locks.
  }
  return access(article, confirm)
}
