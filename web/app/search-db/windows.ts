import type { Database } from 'bun:sqlite'
import { slotWindow, sourceSlots } from '../../../shared/source-runs'
import { pageSize, type Entry } from '../shared'

type Index = { keys: [number, string][]; starts: ReturnType<typeof sourceSlots> }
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
    const starts = sourceSlots(
      keys.map(([, url]) => url),
      pageSize
    )
    index = { keys, starts }
    if (cache.size >= 2) cache.delete(cache.keys().next().value!)
    cache.set(version, index)
  }
  const { keys, starts } = index
  const total = keys.length
  const window = grouped ? slotWindow(starts, total, requested) : undefined
  const page = window?.page ?? Math.min(requested, Math.max(1, Math.ceil(total / pageSize)))
  const start = window?.start ?? (page - 1) * pageSize
  const end = window?.end ?? start + pageSize
  const rows = pageRows(db, keys.slice(start, end))
  return {
    hit,
    result: {
      rows,
      total,
      page,
      slots: window?.slots,
      pageCount: window?.pageCount,
      stacks: window?.stacks
    }
  }
}

export function pageRows(db: Database, keys: [number, string][]) {
  const ids = keys.map(([id]) => id)
  return db
    .query<{ payload: string }, [string]>(
      'SELECT i.payload FROM json_each(?) k CROSS JOIN items i ON i.id=k.value ORDER BY k.key'
    )
    .all(JSON.stringify(ids))
    .map(({ payload }) => JSON.parse(payload) as Entry)
}
