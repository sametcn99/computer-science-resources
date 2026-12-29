import { useEffect } from 'react'
import { loadProfile } from '../profile/state'
import { usePreferences } from '../store'
import { useReader } from '../rss/state'

// The shell, Start and a nested palette share the same stores. Opening a dialog
// must not reload large libraries or reset an in-progress feed request.
let consumers = 0
function refresh() {
  loadProfile()
  usePreferences.persist?.rehydrate()
  useReader.persist?.rehydrate()
}
function storage(e: StorageEvent) {
  if (!e.key || ['csbuddy-profile-v1', 'cs-resources', 'cs-resources-rss'].includes(e.key))
    refresh()
}
function resume(e: PageTransitionEvent) {
  if (e.persisted) refresh()
}
export function useLibraryHydration() {
  useEffect(() => {
    if (++consumers === 1) {
      refresh()
      window.addEventListener('storage', storage)
      window.addEventListener('pageshow', resume)
    }
    return () => {
      if (--consumers === 0) {
        window.removeEventListener('storage', storage)
        window.removeEventListener('pageshow', resume)
      }
    }
  }, [])
}
