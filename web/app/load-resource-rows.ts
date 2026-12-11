import { sourceRuns, sourcePage } from '../../shared/source-runs'
import { pageSize, type Entry } from './shared'

export type ResourcePage = {
  rows: Entry[]
  total: number
  slots?: number
  page: number
  suggestion?: string
}

class ExpiredRanking extends Error {}

export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (response.status === 409) throw new ExpiredRanking()
  if (!response.ok) throw Error('Could not load ' + url.split('?')[0])
  return response.json()
}

export function resourcePages(
  key: string,
  saved?: string[],
  stacked = false,
  onExpired?: () => void
) {
  const url = '/collection-search.json?' + key
  async function read<T>(url: string, signal?: AbortSignal): Promise<T> {
    try {
      return await getJson<T>(url, signal)
    } catch (error) {
      if (error instanceof ExpiredRanking && !signal?.aborted) onExpired?.()
      throw error
    }
  }
  let savedKeys: [number, string][] | undefined
  async function selection(signal?: AbortSignal) {
    if (!savedKeys) {
      const bookmarks = new Set(saved)
      const keys = saved?.length ? await read<[number, string][]>(url + '&mode=keys', signal) : []
      savedKeys = keys.filter(([, link]) => bookmarks.has(link))
    }
    return savedKeys
  }
  async function load(page: number, signal?: AbortSignal): Promise<ResourcePage> {
    if (!saved) {
      const path = url + (stacked ? '&mode=stacked' : '') + '&page=' + page
      if (navigation?.url === path && navigation.until > Date.now()) {
        const prepared = navigation
        navigation = undefined
        const result = await prepared.result
        signal?.throwIfAborted()
        if (result) return result
      }
      return read(path, signal)
    }
    const keys = await selection(signal)
    const ids = keys.map(([id]) => id)
    const window = stacked
      ? sourcePage(
          keys.map(([, url]) => url),
          page,
          pageSize
        )
      : undefined
    const active = Math.min(page, Math.max(1, Math.ceil(ids.length / pageSize)))
    const pick = ids.slice(
      window?.start ?? (active - 1) * pageSize,
      window?.end ?? active * pageSize
    )
    const rows: Entry[] = []
    for (let i = 0; i < pick.length; i += pageSize) {
      const batch = await read<{ rows: Entry[] }>(
        '/collection-search.json?pick=' + pick.slice(i, i + pageSize).join(','),
        signal
      )
      rows.push(...batch.rows)
    }
    return { rows, total: ids.length, page: window?.page ?? active, slots: window?.slots }
  }
  return Object.assign(load, {
    async runs(signal: AbortSignal) {
      return saved
        ? sourceRuns((await selection(signal)).map(([, url]) => url))
        : read<[number, number][]>(url + '&mode=runs', signal)
    }
  })
}

// Keep one in-flight publication lookup across route transitions. Unmounting
// one consumer must not abort another consumer's lookup.
let ranking: { until: number; value: Promise<string | null> } | undefined
export function activeRanking(refresh = false) {
  if (refresh || !ranking || ranking.until < Date.now()) {
    const value = getJson<{ version: string | null }>(
      '/collection-search.json?mode=ranking',
      AbortSignal.timeout(6000)
    )
      .then((data) => data.version)
      .catch(() => null)
    ranking = { until: Date.now() + 60000, value }
  }
  return ranking.value
}

// Start the public first window on navigation intent, in parallel with the
// route payload. A different URL, filter, layout or version cannot consume it.
let navigation:
  | { url: string; until: number; result: Promise<ResourcePage | undefined> }
  | undefined
function pageUrl(base: string, version: string | null) {
  const params = new URLSearchParams({ collection: base, q: '', price: 'all', sort: '0' })
  if (version) params.set('rank', version)
  return '/collection-search.json?' + params + '&mode=stacked&page=1'
}
export function prepareArchive(url: URL) {
  if (
    url.origin !== location.origin ||
    url.search ||
    url.hash ||
    !/^\/(?:resources\/[\w-]+(?:\/[\w-]+)?)?$/.test(url.pathname)
  )
    return
  void activeRanking().then((version) => {
    const path = pageUrl(url.pathname, version)
    navigation = {
      url: path,
      until: Date.now() + 8000,
      result: getJson<ResourcePage>(path, AbortSignal.timeout(8000)).catch(() => undefined)
    }
  })
}

// Combine discovery and the first grouped page on cold visits.
export function firstRanking() {
  if (
    process.env.NEXT_PUBLIC_CSBUDDY_LATEST === '0' ||
    ranking ||
    location.pathname !== '/' ||
    location.search
  )
    return activeRanking()
  const value = fetch(pageUrl('/', 'latest'), { signal: AbortSignal.timeout(6000) })
    .then(async (response) => {
      const rank = response.headers.get('X-Catalog-Rank')
      if (!response.ok || !rank) throw Error('Missing rank')
      const version = rank === 'editorial' ? null : rank
      const result = await response.json()
      navigation = {
        url: pageUrl('/', version),
        until: Date.now() + 8000,
        result: Promise.resolve(result)
      }
      return version
    })
    .catch(() => activeRanking(true))
  ranking = { value, until: Date.now() + 60000 }
  return value
}
