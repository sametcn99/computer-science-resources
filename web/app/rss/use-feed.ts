import { useEffect, useMemo, useState, useRef } from 'react'
import { groupedLength } from '../../../shared/source-runs'
import { pageSize } from '../shared'
import type { Post } from '../../../shared/rss/posts'

type Page = { rows: Post[]; total: number; next: number | null }
type Batch = Page & { key: string; read?: Set<string>; ids?: Keys; limit: number }
type Keys = [number, string, string?][]
type Facets = { sources: [string, string][]; version: string }
const endpoint = '/rss/search.json?'

class Expired extends Error {}
async function request<T>(params: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(endpoint + params, { signal })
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
  onRefresh?: () => void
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
  const [refresh, setRefresh] = useState(false)
  const [latest, setLatest] = useState({ version, count, initial, updated: '' })
  const query = 'version=' + latest.version + (key ? '&' + key : '') + (stacked ? '&stack=1' : '')
  const first = useMemo<Batch>(
    () => ({
      key: 'version=' + latest.version,
      rows: latest.initial,
      total: latest.count,
      next: latest.count > pageSize ? pageSize : null,
      limit: pageSize
    }),
    [latest]
  )
  const page =
    batch?.key === query && batch.read === read && batch.limit <= limit
      ? batch
      : query === first.key && !read
        ? first
        : undefined
  const needsPage = !saved && (!page || (page.limit < limit && page.next !== null))
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry reloads a failed request.
  useEffect(() => {
    const controller = new AbortController()
    setSourceError(false)
    request<Facets>('mode=sources&version=' + latest.version, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setFacets(data)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error instanceof Expired) setRefresh(true)
        else setSourceError(true)
      })
    return () => controller.abort()
  }, [latest.version, attempt])
  useEffect(() => {
    if (latest.count) return
    const timer = setInterval(() => setRefresh(true), 15000)
    return () => clearInterval(timer)
  }, [latest.count])
  // An expired cursor must restart at the new first page, never append across publications.
  useEffect(() => {
    if (!refresh) return
    const controller = new AbortController()
    request<typeof latest>('mode=initial', controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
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
      if (read) {
        // Intersect only public identities locally. Read history never leaves the browser.
        if (!ids) {
          const data =
            keys.current?.query === query
              ? keys.current.data
              : await request<Keys>(query + '&mode=keys', signal)
          if (signal.aborted) return
          keys.current = { query, data }
          ids = data.filter(([, url]) => !read.has(url))
        }
        const remaining = ids.slice(after)
        const end = stacked ? groupedLength(remaining, pageSize, (key) => key[2]!) : pageSize
        const pick = remaining.slice(0, end).map(([id]) => id)
        const rows: Post[] = []
        for (let i = 0; i < pick.length; i += pageSize) {
          const batch = await request<Page>(
            'version=' + latest.version + '&pick=' + pick.slice(i, i + pageSize).join(','),
            signal
          )
          rows.push(...batch.rows)
        }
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
          ids,
          limit: (page?.limit ?? 0) + pageSize,
          rows: [...(page?.rows ?? []), ...result.rows]
        })
    }
    load().catch((error) => {
      if (signal.aborted) return
      if (error instanceof Expired) setRefresh(true)
      else setFailure(true)
    })
    return () => controller.abort()
  }, [page, query, needsPage, read, latest.version, attempt, refresh, expiredError, stacked])
  async function markAll(mark: (urls: string[], seen: boolean) => void) {
    setMarking(true)
    try {
      const data =
        keys.current?.query === query
          ? keys.current.data
          : await request<Keys>(query + '&mode=keys')
      keys.current = { query, data }
      mark(
        data.map(([, url]) => url),
        true
      )
    } catch (error) {
      if (error instanceof Expired) setRefresh(true)
      else setMarkError(query)
    } finally {
      setMarking(false)
    }
  }
  const error = (failure && needsPage) || sourceError || markError === query || expiredError
  return {
    page,
    facets,
    latest,
    marking,
    markAll,
    error,
    loading: !error && (needsPage || !facets || refresh),
    retry: () => {
      setFailure(false)
      setMarkError(undefined)
      if (expiredError) {
        setExpiredError(false)
        setRefresh(true)
      } else retry((n) => n + 1)
    }
  }
}
