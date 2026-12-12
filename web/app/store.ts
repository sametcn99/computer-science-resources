import moves from '../../shared/resource-moves.json'
import type { Entry } from './shared'
import { notify } from './notice'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const migrated = new Map(moves.map((move) => [move.previous, move.current]))
export function migrateSaved(saved: string[]) {
  return [...new Set(saved.map((url) => migrated.get(url) ?? url))]
}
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
      setStacked: (stacked) => set({ stacked }),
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
          notify('Saved ' + row.name, 'success', 'resource:' + url)
          return
        }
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
          },
          'resource:' + url
        )
      },
      setView: (view) => set({ view })
    }),
    {
      name: 'cs-resources',
      skipHydration: true,
      version: 2,
      migrate: (stored) => {
        const preferences = { ...(stored as Preferences & { animate?: boolean }) }
        delete preferences.animate
        preferences.saved = migrateSaved(preferences.saved ?? [])
        for (const previous of migrated.keys()) delete preferences.snapshots?.[previous]
        return preferences
      }
    }
  )
)
