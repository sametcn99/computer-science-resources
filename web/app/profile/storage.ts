import type { PersistStorage } from 'zustand/middleware'
import { z } from 'zod'
import { notify } from '../notice'

// Validate before hydration. A broken store must never reach a render or be
// silently overwritten by the next persisted action.
export function storage<T>(fields: z.ZodType, latest: number): PersistStorage<T> {
  let damaged = false
  const envelope = z.object({ state: fields, version: z.int().min(0).max(latest).default(0) })
  return {
    getItem(name) {
      try {
        const raw = localStorage.getItem(name)
        const stored = raw === null ? null : envelope.parse(JSON.parse(raw))
        if (stored && !Object.keys(stored.state as object).length) throw Error('Missing library')
        damaged = false
        return stored as { state: T; version: number } | null
      } catch (error) {
        damaged = true
        notify('Unreadable library. Recover a backup in Profile → Import & export.', 'error')
        throw error
      }
    },
    setItem(name, value) {
      if (damaged) {
        notify('Changes are temporary until you recover your library.', 'error')
        return
      }
      try {
        localStorage.setItem(name, JSON.stringify(value))
      } catch {
        notify('Storage full or unavailable. Export a backup before leaving this page.', 'error')
      }
    },
    removeItem(name) {
      localStorage.removeItem(name)
    }
  }
}
