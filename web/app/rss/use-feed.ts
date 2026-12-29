import { type Copy, type FeedKey, visibleKeys, storyGroups } from './story-view'
import type { Settings } from '../profile/local'
import { notify } from '../notice'
import { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import { groupedLength } from '../../../shared/source-runs'
import { pageSize } from '../shared'
import type { Post } from '../../../shared/rss/posts'

type Page = {
  rows: Post[]
  total: number
  next: number | null
  copies?: Map<string, Copy[]>
  articleTotal?: number
}
type Batch = Page & {
  key: string
  read?: Set<string>
  ids?: Keys
  limit: number
  storyPrefs?: Settings
}
type Keys = FeedKey[]
type Facets = {
  sources: [string, string][]
  topics: { name: string; count: number }[]
  version: string
}
const endpoint = '/rss/search.json?'

class Expired extends Error {}
async function request<T>(params: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(endpoint + params, { signal, headers: { 'X-CSBuddy-Reader': '1' } })
  if (response.status === 409) throw new Expired()
  if (!response.ok) throw Error('Could not load feed')
  return response.json()
}

export function useFeed(
  initial: Post[],
  version: string,
  count: number,
  key: string,
  limit: number,
  read: Set<string> | undefined,
  saved: boolean,
  stacked: boolean,
  needSources: boolean,
  seed?: { extra: Post[]; next: number | null },
  onRefresh?: () => void,
  storyPrefs?: Settings
) {
  const [attempt, retry] = useState(0)
  const [facets, setFacets] = useState<Facets>()
  const [failure, setFailure] = useState(false)
  const [sourceError, setSourceError] = useState(false)
  const [batch, setBatch] = useState<Batch>()
  const [marking, setMarking] = useState(false)
  const [markError, setMarkError] = useState<string>()
  const keys = useRef<{ query: string; data: Keys } | null>(null)
  const [expiredError, setExpiredError] = useState(false)
  const [newer, setNewer] = useState(false)
  const attempted = useRef<string | null>(null)
  const [refresh, setRefresh] = useState(false)
  const [latest, setLatest] = useState({ version, count, initial, updated: '' })
  const query =
    'version=' +
    latest.version +
    (key ? '&' + key : '') +
    (stacked ? '&stack=1' : storyPrefs ? '&stories=1' : '')
  const expire = useCallback(() => {
    if (attempted.current === latest.version) {
      setExpiredError(true)
      return
    }
    attempted.current = latest.version
    setRefresh(true)
  }, [latest.version])
  const grouped = stacked && latest.version === version ? seed : undefined
  const first = useMemo<Batch>(
    () => ({
      key: 'version=' + latest.version + (grouped ? '&stack=1' : ''),
      rows: grouped ? [...latest.initial, ...grouped.extra] : latest.initial,
      total: latest.count,
      next: grouped ? grouped.next : latest.count > pageSize ? pageSize : null,
      limit: pageSize
    }),
    [latest, grouped]
  )
  const page =
    batch?.key === query &&
    batch.read === read &&
    batch.storyPrefs === storyPrefs &&
    batch.limit <= limit
      ? batch
      : query === first.key && !read
        ? first
        : undefined
  const fetchSources = needSources || latest.version !== version
  const needsPage = !saved && (!page || (page.limit < limit && page.next !== null))
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry reloads a failed request.
  useEffect(() => {
    if (refresh || expiredError || !fetchSources || facets?.version === latest.version) return
    const controller = new AbortController()
    setSourceError(false)
    request<Facets>('mode=facets&version=' + latest.version, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setFacets(data)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error instanceof Expired) expire()
        else setSourceError(true)
      })
    return () => controller.abort()
  }, [latest.version, attempt, fetchSources, facets?.version, expire, refresh, expiredError])
  useEffect(() => {
    if (latest.count) {
      const controller = new AbortController()
      const timer = setInterval(async () => {
        if (document.hidden) return
        try {
          const response = await fetch('/rss/meta.json', { signal: controller.signal })
          if (response.ok) setNewer((await response.json()).version !== latest.version)
        } catch {
          /* A failed poll does not invalidate the visible publication. */
        }
      }, 60000)
      return () => {
        clearInterval(timer)
        controller.abort()
      }
    }
    const timer = setInterval(() => setRefresh(true), 15000)
    return () => clearInterval(timer)
  }, [latest.count, latest.version])
  // An expired cursor must restart at the new first page, never append across publications.
  useEffect(() => {
    if (!refresh) return
    const controller = new AbortController()
    request<typeof latest>('mode=initial', controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          if (attempted.current && attempted.current !== data.version)
            notify('The feed was updated. Showing the latest publication.')
          setNewer(false)
          setLatest(data)
          setBatch(undefined)
          onRefresh?.()
          setRefresh(false)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setExpiredError(true)
          setRefresh(false)
        }
      })
    return () => controller.abort()
  }, [refresh, onRefresh])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry repeats the same page request.
  useEffect(() => {
    if (!needsPage || refresh || expiredError) return
    const controller = new AbortController()
    const { signal } = controller
    setFailure(false)
    async function load() {
      const after = page?.next ?? 0
      let result: Page
      let ids = page?.ids
      if (read || storyPrefs) {
        // Intersect only public identities locally. Read history never leaves the browser.
        if (!ids) {
          const data =
            keys.current?.query === query
              ? keys.current.data
              : await request<Keys>(query + '&mode=keys', signal)
          if (signal.aborted) return
          keys.current = { query, data }
          ids = visibleKeys(data, read, storyPrefs)
        }
        const groups = storyPrefs ? storyGroups(ids) : undefined
        const slots = groups?.slice(after, after + pageSize)
        const remaining = ids.slice(after)
        const end = stacked ? groupedLength(remaining, pageSize, (key) => key[2]!) : pageSize
        const pick = slots?.flat() ?? remaining.slice(0, end)
        // Reuse public rows already displayed in this publication, even across filters.
        const known = new Map(
          [
            ...first.rows,
            ...(batch?.key.startsWith('version=' + latest.version + '&') ? batch.rows : [])
          ].map((row) => [row.url, row])
        )
        const missing = pick.filter(([, url]) => !known.has(url)).map(([id]) => id)
        for (let i = 0; i < missing.length; i += 2 * pageSize) {
          const parts = [
            missing.slice(i, i + pageSize),
            missing.slice(i + pageSize, i + 2 * pageSize)
          ].filter((ids) => ids.length)
          const pages = await Promise.all(
            parts.map((ids) =>
              request<Page>('version=' + latest.version + '&pick=' + ids.join(','), signal)
            )
          )
          for (const part of pages) for (const row of part.rows) known.set(row.url, row)
        }
        const rows = pick.map(([, url]) => known.get(url)!)
        if (rows.some((row) => !row)) throw Error('Incomplete feed window')
        if (slots && groups) {
          const copies = new Map(page?.copies)
          const firsts = slots.map(([representative, ...others]) => {
            const main = known.get(representative[1])!
            if (others.length)
              copies.set(
                main.url,
                others.map((key) => ({ post: known.get(key[1])!, reason: key[4]! }))
              )
            return main
          })
          const next = after + slots.length
          result = {
            rows: firsts,
            copies,
            total: groups.length,
            articleTotal: ids.length,
            next: next < groups.length ? next : null
          }
        } else
          result = {
            rows,
            total: ids.length,
            next: after + pick.length < ids.length ? after + pick.length : null
          }
      } else result = await request<Page>(query + '&after=' + after, signal)
      if (!signal.aborted)
        setBatch({
          ...result,
          key: query,
          read,
          storyPrefs,
          ids,
          limit: (page?.limit ?? 0) + pageSize,
          rows: key.includes('window=')
            ? Array.from(
                new Map([...(page?.rows ?? []), ...result.rows].map((p) => [p.url, p])).values()
              )
            : [...(page?.rows ?? []), ...result.rows]
        })
    }
    load().catch((error) => {
      if (signal.aborted) return
      if (error instanceof Expired) expire()
      else setFailure(true)
    })
    return () => controller.abort()
  }, [
    page,
    first,
    batch,
    query,
    key,
    needsPage,
    read,
    latest.version,
    expire,
    attempt,
    refresh,
    expiredError,
    storyPrefs,
    stacked
  ])
  async function markAll(mark: (urls: string[], seen: boolean, explicit?: boolean) => void) {
    setMarking(true)
    try {
      const data =
        keys.current?.query === query
          ? keys.current.data
          : await request<Keys>(query + '&mode=keys')
      keys.current = { query, data }
      mark(
        visibleKeys(data, read, storyPrefs).map(([, url]) => url),
        true,
        true
      )
    } catch (error) {
      if (error instanceof Expired) expire()
      else setMarkError(query)
    } finally {
      setMarking(false)
    }
  }
  const error = (failure && needsPage) || markError === query || expiredError
  return {
    page,
    newer,
    refresh: () => setRefresh(true),
    facets: facets?.version === latest.version ? facets : undefined,
    latest,
    sourceError,
    marking,
    markAll,
    knownKeys: storyPrefs
      ? page?.ids
      : keys.current?.query === query
        ? keys.current.data
        : undefined,
    error,
    loading: !error && (needsPage || refresh),
    retry: () => {
      attempted.current = null
      setFailure(false)
      setMarkError(undefined)
      if (expiredError) {
        setExpiredError(false)
        setRefresh(true)
      } else retry((n) => n + 1)
    }
  }
}
