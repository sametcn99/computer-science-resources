import { expect } from 'bun:test'
import { Database } from 'bun:sqlite'
import { sourceHost } from '../../shared/source-runs'
import { catalogOrder, currentCatalogOrder } from '../../shared/runtime/catalog-order'
import { catalogOrderId } from '../../web/app/catalog'
import { pageSize } from '../../web/app/shared'
import { queryCatalog } from '../../web/app/search-db/catalog'
import { readOptions } from '../cli-options'
import { summary } from './common'

// Isolate the cost of a ranked, unfiltered home page. No HTTP or writes.
const { flags, positionals } = readOptions([], ['--planner-join'])
if (positionals.length) throw Error('Unexpected argument ' + positionals[0])
const join = flags.has('--planner-join') ? 'JOIN' : 'CROSS JOIN'
const version = currentCatalogOrder(catalogOrderId)
if (!version) throw Error('Set CSBUDDY_STORAGE to the ranked copy')
const order = catalogOrder(catalogOrderId, version, '/')
if (!order) throw Error('Missing root ranking')
const db = new Database('web/.search/resources.sqlite', { readonly: true })
try {
  const start = performance.now()
  const urls: string[] = JSON.parse(order)
  const starts: number[] = []
  let previous = ''
  for (const [index, url] of urls.entries()) {
    const host = sourceHost(url)
    if (host !== previous) starts.push(index)
    previous = host
  }
  const boundaries = Array.from(
    { length: Math.ceil(starts.length / pageSize) },
    (_, i) => starts[i * pageSize]
  )
  const setupMs = performance.now() - start
  const statement = db.query<{ payload: string }, [string]>(
    `SELECT i.payload FROM json_each(?) k ${join} items i ON i.url=k.value ${join} membership m ON m.id=i.id AND m.base='/' ORDER BY k.key`
  )
  function cached(page: number) {
    const slice = urls.slice(boundaries[page - 1], boundaries[page])
    const rows = statement.all(JSON.stringify(slice)).map((r) => JSON.parse(r.payload))
    return { rows, total: urls.length, slots: starts.length, page, suggestion: undefined }
  }
  const current = (page: number) =>
    queryCatalog(db, '', '/', 'all', '0', page, false, false, true, order)
  const pages = [1, 2, 100, boundaries.length]
  if (boundaries.length < 100) throw Error('Expected at least 100 groups of pages')
  const results = []
  for (const page of pages) {
    expect(current(page)).toEqual(cached(page))
    const baseline: number[] = [],
      candidate: number[] = []
    for (let i = 0; i < 53; i++) {
      for (const f of i % 2 ? [current, cached] : [cached, current]) {
        const start = performance.now()
        const result = f(page)
        const elapsed = performance.now() - start
        if (!result?.rows.length) throw Error('Empty page')
        if (i >= 3) (f === current ? baseline : candidate).push(elapsed)
      }
    }
    results.push({
      page,
      baseline: summary(baseline),
      candidate: summary(candidate),
      samples: { baseline, candidate }
    })
  }
  console.log(
    JSON.stringify(
      {
        version,
        join,
        setupMs,
        urls: urls.length,
        slots: starts.length,
        pages: boundaries.length,
        results
      },
      null,
      2
    )
  )
} finally {
  db.close()
}
