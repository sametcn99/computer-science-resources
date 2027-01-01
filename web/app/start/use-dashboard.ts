import { useMemo, useState, useEffect } from 'react'
import { useReader } from '../rss/state'
import { usePreferences } from '../store'
import { initial } from '../profile/local'
import { useProfile } from '../profile/state'
import { enabled } from '../discovery/features'
import { countAction, useDeviceOption, useVisit } from '../discovery/device'
import { useLibraryHydration } from '../discovery/hydrate'
import { type Card, type StoryPost, dashboard } from '../discovery/brief'
import { resourceHit } from '../discovery/library'
import { useBrief, useClock } from './use-brief'
import { useStart, defaults } from './preferences'
import { useActivity, pruneActivity } from './activity'

type Selection = 'unread' | 'saved' | 'published' | 'added'
export function useDashboard() {
  const store = useStart()
  const local = useActivity()
  const [shuffle, rotate] = useState(0)
  const active = enabled('start')
  useLibraryHydration()
  const { ready, failed, prefs } = useProfile()
  const { saved, read } = useReader()
  const { saved: favorites, snapshots, stacked } = usePreferences()
  const hidden = useDeviceOption('hide-personal', '0', '1') === '1'
  const privateView = ready && !hidden && (!enabled('workspace') || enabled('personalization'))
  const stories = useDeviceOption('stories') === '1' && enabled('stories') && !stacked
  const { visit, off, temporary } = useVisit()
  const now = useClock()
  const { data, loading, failed: networkError, more, retry, restarted } = useBrief(active)
  const [selection, select] = useState<Selection>()
  const [transient, warn] = useState(false)
  const date = new Date(now ?? 0)
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
  useEffect(() => {
    if (privateView && day) pruneActivity(day)
  }, [day, privateView])
  const personal = privateView ? prefs : initial

  const settings = privateView && enabled('workspace') ? store.value : defaults
  const extra = useMemo(
    () => [
      ...settings.links.map((r) => r.url),
      ...(privateView && settings.history
        ? local.recent.flatMap((r) => (r.url ? [r.url] : []))
        : [])
    ],
    [settings.links, settings.history, local.recent, privateView]
  )
  const { eligible, today, picks, unread, published, added, partialResources } = useMemo(
    () =>
      dashboard(
        data,
        personal,
        privateView ? read : [],
        visit,
        day,
        stories,
        now ?? 0,
        privateView ? favorites : [],
        privateView ? saved : [],
        enabled('queue'),
        settings.interests,
        extra,
        shuffle
      ),
    [
      data,
      personal,
      privateView,
      read,
      visit,
      day,
      stories,
      now,
      favorites,
      saved,
      settings.interests,
      extra,
      shuffle
    ]
  )
  const articleSources = useMemo(
    () => new Map(data?.posts.map((post) => [post.url, post.source])),
    [data]
  )
  const savedCards = useMemo(
    () =>
      favorites.map((url) => {
        const row = snapshots[url]?.row
        return row
          ? { ...row, href: resourceHit(row, true).href }
          : { url, name: url, topic: 'Favorite link', addedAt: '', href: url }
      }),
    [favorites, snapshots]
  )
  const hasHistory = privateView && !off && !!visit?.previous
  const canShowRSS = !!data && !data.unavailable
  const canLoadPosts = data?.nextPosts != null
  const tabs: {
    id: Selection
    name: string
    posts: StoryPost[]
    cards: Card[]
    partial?: boolean
    part?: 'posts' | 'resources'
  }[] = []
  if (canShowRSS)
    tabs.push({
      id: 'unread',
      name: 'Unread articles',
      posts: unread,
      cards: [],
      partial: canLoadPosts,
      part: 'posts'
    })
  tabs.push({ id: 'saved', name: 'Saved items', posts: saved, cards: savedCards })
  if (hasHistory) {
    if (canShowRSS)
      tabs.push({
        id: 'published',
        name: 'New articles',
        posts: published,
        cards: [],
        partial: canLoadPosts,
        part: 'posts'
      })
    if (data)
      tabs.push({
        id: 'added',
        name: 'New resources',
        posts: [],
        cards: added,
        partial: partialResources,
        part: 'resources'
      })
  }
  const selected = tabs.find((t) => t.id === selection)
  useEffect(() => {
    if (active) countAction('start_used')
  }, [active])

  return {
    active,
    ready,
    failed,
    prefs: personal,
    saved: privateView ? saved : [],
    read: privateView ? read : [],
    articleSources,
    savedCards: privateView ? savedCards : [],
    settings,
    store,
    hidden,
    privateView,
    visit,
    off,
    temporary,
    now,
    data,
    loading,
    networkError,
    more,
    retry,
    restarted,
    selection,
    select,
    transient,
    warn,
    day,
    today,
    picks,
    eligible,
    unread,
    hasHistory,
    canLoadPosts,
    tabs,
    selected,
    rotate
  }
}
export type Board = ReturnType<typeof useDashboard>
