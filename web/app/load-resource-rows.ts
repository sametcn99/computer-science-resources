import { sourceRuns, sourcePage } from '../../shared/source-runs'
import { pageSize, type Entry } from './shared'

export type ResourcePage = {
  rows: Entry[]
  total: number
  slots?: number
  page: number
  suggestion?: string
}

export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error('Could not load ' + url.split('?')[0])
  return response.json()
}

export function resourcePages(key: string, saved?: string[], stacked = false) {
  const url = '/collection-search.json?' + key
  let savedKeys: [number, string][] | undefined
  async function selection(signal?: AbortSignal) {
    if (!savedKeys) {
      const bookmarks = new Set(saved)
      const keys = saved?.length
        ? await getJson<[number, string][]>(url + '&mode=keys', signal)
        : []
      savedKeys = keys.filter(([, link]) => bookmarks.has(link))
    }
    return savedKeys
  }
  async function load(page: number, signal?: AbortSignal): Promise<ResourcePage> {
    if (!saved) return getJson(url + (stacked ? '&mode=stacked' : '') + '&page=' + page, signal)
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
      const batch = await getJson<{ rows: Entry[] }>(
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
        : getJson<[number, number][]>(url + '&mode=runs', signal)
    }
  })
}
