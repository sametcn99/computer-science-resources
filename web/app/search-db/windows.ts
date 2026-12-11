import type { Database } from 'bun:sqlite'
import { sourceHost } from '../../../shared/source-runs'
import { pageSize, type Entry } from '../shared'

type Index = { keys: [number, string][]; starts: number[] }
const databases = new WeakMap<Database, Map<string, Index>>()

// Build from the authoritative SQL order. Partial publications and editorial ties
// therefore behave exactly like search. Keep at most two complete root orders.
export function indexedPage(
  db: Database,
  version: string,
  requested: number,
  grouped: boolean,
  build: () => [number, string][]
) {
  let cache = databases.get(db)
  if (!cache) {
    cache = new Map()
    databases.set(db, cache)
  }
  let index = cache.get(version)
  const hit = !!index
  if (!index) {
    const keys = build()
    const starts: number[] = []
    let previous = ''
    for (const [i, [, url]] of keys.entries()) {
      const host = sourceHost(url)
      if (host !== previous) starts.push(i)
      previous = host
    }
    index = { keys, starts }
    if (cache.size >= 2) cache.delete(cache.keys().next().value!)
    cache.set(version, index)
  }
  const { keys, starts } = index
  const total = keys.length
  const slots = grouped ? starts.length : undefined
  const page = Math.min(requested, Math.max(1, Math.ceil((slots ?? total) / pageSize)))
  const offset = (page - 1) * pageSize
  const start = grouped ? (starts[offset] ?? 0) : offset
  const end = grouped ? (starts[offset + pageSize] ?? total) : offset + pageSize
  const ids = keys.slice(start, end).map(([id]) => id)
  const rows = db
    .query<{ payload: string }, [string]>(
      'SELECT i.payload FROM json_each(?) k CROSS JOIN items i ON i.id=k.value ORDER BY k.key'
    )
    .all(JSON.stringify(ids))
    .map(({ payload }) => JSON.parse(payload) as Entry)
  return { hit, result: { rows, total, page, slots } }
}
