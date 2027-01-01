import { setOption, readOption } from './discovery/device'
import { track } from './start/activity'
import { feature } from './metrics/client'
import { storage } from './profile/storage'
import { resourcePatch } from './profile/store-schema'
import { migrateSaved, migrateSnapshots } from './profile/moves'
export { migrateSaved } from './profile/moves'
import type { Entry } from './shared'
import { notify } from './notice'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Preferences = {
  saved: string[]
  pins: { href: string; label: string }[]
  snapshots: Record<string, { row: Entry; at: number; catalog?: string }>
  refresh: (rows: Entry[]) => void
  stacked: boolean
  setStacked: (stacked: boolean) => void
  infinite: boolean
  setInfinite: (infinite: boolean) => void
  view: 'grid' | 'list'
  toggle: (row: Entry) => void
  setView: (view: Preferences['view']) => void
}
export const usePreferences = create<Preferences>()(
  persist(
    (set, get) => ({
      saved: [],
      pins: [],
      snapshots: {},
      refresh: (rows) =>
        set((state) => {
          const snapshots = { ...state.snapshots }
          for (const row of rows)
            if (state.saved.includes(row.url))
              snapshots[row.url] = { row, at: Date.now(), catalog: document.body.dataset.catalog }
          return {
            snapshots: Object.fromEntries(
              Object.entries(snapshots)
                .sort((a, b) => b[1].at - a[1].at)
                .slice(0, 150)
            )
          }
        }),
      stacked: true,
      setStacked: (stacked) => {
        if (stacked && readOption('stories') === '1') setOption('stories', '0')
        set({ stacked })
      },
      infinite: false,
      setInfinite: (infinite) => set({ infinite }),
      view: 'grid',
      toggle: (row) => {
        const { saved, snapshots } = get()
        const url = row.url
        const at = saved.indexOf(url)
        if (at === -1) {
          set({ saved: [...saved, url] })
          get().refresh([row])
          track('saved', [url])
          feature('resource_save')
          notify('Saved ' + row.name, 'success', 'resource:' + url)
          return
        }
        const undoSave = track('saved', [url], false)
        const next = { ...snapshots }
        delete next[url]
        set({ saved: saved.filter((item) => item !== url), snapshots: next })
        notify(
          'Removed ' + row.name,
          () => {
            const current = [...get().saved]
            if (current.includes(url)) return
            current.splice(at, 0, url)
            set({ saved: current })
            get().refresh([row])
            undoSave?.()
          },
          'resource:' + url
        )
      },
      setView: (view) => set({ view })
    }),
    {
      name: 'cs-resources',
      storage: storage<Preferences>(resourcePatch, 2),
      skipHydration: true,
      version: 2,
      merge: (stored, current) => {
        const data = { ...current, ...(stored as Partial<Preferences>) }
        return {
          ...data,
          saved: migrateSaved(data.saved),
          snapshots: migrateSnapshots(data.snapshots)
        }
      },
      migrate: (stored) => {
        const preferences = { ...(stored as Preferences & { animate?: boolean }) }
        delete preferences.animate
        return preferences
      }
    }
  )
)
