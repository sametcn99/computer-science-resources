import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Preferences = {
  saved: string[]
  view: 'grid' | 'list'
  toggle: (url: string) => void
  setView: (view: Preferences['view']) => void
}
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      saved: [],
      view: 'grid',
      toggle: (url) =>
        set((state) => ({
          saved: state.saved.includes(url)
            ? state.saved.filter((item) => item !== url)
            : [...state.saved, url]
        })),
      setView: (view) => set({ view })
    }),
    { name: 'cs-resources', skipHydration: true }
  )
)
