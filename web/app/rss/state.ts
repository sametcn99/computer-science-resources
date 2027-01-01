import { migrateReader } from '../profile/moves'
import { storage } from '../profile/storage'
import { readerPatch } from '../profile/store-schema'
import { track } from '../start/activity'
import { report } from './events'
import { notify } from '../notice'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SavedView } from './filters'
import { redistribute, type Post } from '../../../shared/rss/posts'

// A later visit to a post confirms that read even while a bulk undo is visible.
let undoable = new Set<string>()
type View = 'grid' | 'list' | 'compact'

type ReaderState = {
  saved: Post[]
  read: string[]
  readAt: Record<string, number>
  savedViews: SavedView[]
  addView: (view: SavedView) => void
  removeView: (id: string) => void
  view: View
  infinite: boolean
  setInfinite: (enabled: boolean) => void
  setView: (view: View) => void
  save: (post: Post, recordActivity?: boolean) => void
  mark: (urls: string[], read: boolean, explicit?: boolean) => void
}
export const useReader = create<ReaderState>()(
  persist(
    (set, get) => ({
      saved: [],
      read: [],
      readAt: {},
      view: 'grid',
      infinite: false,
      setInfinite: (infinite) => set({ infinite }),
      savedViews: [],
      addView: (view) => set((state) => ({ savedViews: [...state.savedViews, view] })),
      removeView: (id) =>
        set((state) => ({ savedViews: state.savedViews.filter((view) => view.id !== id) })),
      setView: (view) => set({ view }),
      save: (post, recordActivity = true) => {
        const { saved } = get()
        const at = saved.findIndex((p) => p.url === post.url)
        if (at < 0) {
          set({ saved: [redistribute(post), ...saved] })
          if (recordActivity) {
            track('saved', [post.url])
            report(post, 'save')
          }
          notify('Article saved', 'success', 'article:' + post.url)
          return
        }
        const undoSave = recordActivity ? track('saved', [post.url], false) : undefined
        set({ saved: saved.filter((p) => p.url !== post.url) })
        notify(
          'Removed saved article',
          () => {
            const next = [...get().saved]
            if (next.some((p) => p.url === post.url)) return
            next.splice(at, 0, post)
            set({ saved: next })
            undoSave?.()
          },
          'article:' + post.url
        )
      },
      mark: (urls, read, explicit = false) => {
        for (const url of urls) undoable.delete(url)
        const next = new Set(get().read)
        const changed = urls.filter((url) => next.has(url) !== read)
        if (!changed.length) return
        for (const url of changed)
          if (read) next.add(url)
          else next.delete(url)
        const previous = get().readAt
        const readAt = { ...previous }
        const now = Date.now()
        for (const url of changed)
          if (read) readAt[url] = now
          else delete readAt[url]
        set({ read: [...next], readAt })
        const undoActivity = track('read', changed, read)
        if (urls.length > 1 || explicit || !read) {
          const delta = new Set(changed)
          undoable = delta
          notify(
            'Marked ' +
              changed.length +
              (changed.length === 1 ? ' article' : ' articles') +
              (read ? ' read' : ' unread'),
            () => {
              const current = new Set(get().read)
              for (const url of delta)
                if (read) current.delete(url)
                else current.add(url)
              const readAt = { ...get().readAt }
              for (const url of delta)
                if (previous[url] !== undefined) readAt[url] = previous[url]
                else delete readAt[url]
              set({ read: [...current], readAt })
              undoActivity?.(delta)
            }
          )
        }
      }
    }),
    {
      name: 'cs-resources-rss',
      storage: storage<ReaderState>(readerPatch, 0),
      skipHydration: true,
      merge: (stored, current) => migrateReader({ ...current, ...(stored as Partial<ReaderState>) })
    }
  )
)
