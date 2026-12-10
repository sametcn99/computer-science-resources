import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Post } from './posts'

type View = 'grid' | 'list' | 'compact'

type ReaderState = {
  saved: Post[]
  read: string[]
  view: View
  setView: (view: View) => void
  save: (post: Post) => void
  mark: (urls: string[], read: boolean) => void
}
export const useReader = create<ReaderState>()(
  persist(
    (set) => ({
      saved: [],
      read: [],
      view: 'grid',
      setView: (view) => set({ view }),
      save: (post) =>
        set((state) => ({
          saved: state.saved.some((p) => p.url === post.url)
            ? state.saved.filter((p) => p.url !== post.url)
            : [post, ...state.saved]
        })),
      mark: (urls, read) =>
        set((state) => {
          const next = new Set(state.read)
          for (const url of urls) {
            if (read) next.add(url)
            else next.delete(url)
          }
          return { read: [...next] }
        })
    }),
    { name: 'cs-resources-rss', skipHydration: true }
  )
)
