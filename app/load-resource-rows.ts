import { pageSize, type Entry } from './shared'

export type ResourcePage = { rows: Entry[]; total: number; page: number; suggestion?: string }

export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error('Could not load ' + url.split('?')[0])
  return response.json()
}

export function resourcePages(key: string, saved?: string[]) {
  const url = '/collection-search.json?' + key
  let ids: number[] | undefined
  return async (page: number, signal?: AbortSignal): Promise<ResourcePage> => {
    if (!saved) return getJson(url + '&page=' + page, signal)
    if (!ids) {
      const bookmarks = new Set(saved)
      const keys = saved.length ? await getJson<[number, string][]>(url + '&mode=keys', signal) : []
      ids = keys.filter(([, link]) => bookmarks.has(link)).map(([id]) => id)
    }
    const active = Math.min(page, Math.max(1, Math.ceil(ids.length / pageSize)))
    const pick = ids.slice((active - 1) * pageSize, active * pageSize)
    const { rows } = pick.length
      ? await getJson<{ rows: Entry[] }>('/collection-search.json?pick=' + pick.join(','), signal)
      : { rows: [] }
    return { rows, total: ids.length, page: active }
  }
}
