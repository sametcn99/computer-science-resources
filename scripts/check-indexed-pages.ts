import { expect } from 'bun:test'
import { catalogOrder, currentCatalogOrder } from '../shared/runtime/catalog-order'
import { catalogOrderId } from '../web/app/catalog'
import { buildCatalog } from '../web/app/search-db/build'
import { catalogDatabase, queryCatalog } from '../web/app/search-db/catalog'
import { indexedPage } from '../web/app/search-db/windows'
import type { Database } from 'bun:sqlite'

function test(db: Database, rank?: string) {
  let builds = 0
  function read(page: number, grouped: boolean) {
    const expected = queryCatalog(db, '', '/', 'all', '0', page, false, false, grouped, rank)!
    const { hit, result } = indexedPage(db, rank ?? 'editorial', page, grouped, () => {
      builds++
      return queryCatalog(db, '', '/', 'all', '0', 1, false, true, false, rank)!.keys as [
        number,
        string
      ][]
    })
    expect(hit).toBe(page !== 1 || !grouped)
    expect(result).toEqual({
      rows: expected.rows,
      page: expected.page,
      total: expected.total,
      slots: expected.slots,
      pageCount: expected.pageCount,
      stacks: expected.stacks
    })
    return result
  }
  const first = read(1, true)
  const pages = first.pageCount!
  for (let p = 2; p <= pages; p++) read(p, true)
  read(pages + 100, true)
  for (const p of [1, 2, 100, 10000]) read(p, false)
  expect(builds).toBe(1)
  console.log('Identical grouped pages', pages, 'resources', first.total)
}

const db = await catalogDatabase()
const version = currentCatalogOrder(catalogOrderId)
test(db, version ? catalogOrder(catalogOrderId, version, '/') : undefined)
db.close()
for (const count of [0, 1, 130]) {
  const rows = Array.from({ length: count }, (_, i) => ({
    name: String(i),
    addedAt: '2026-05-16T21:47:34Z',
    slug: String(i),
    category: 'courses',
    topic: 'Programming',
    description: 'Example',
    price: 'free',
    url: 'https://' + (i < 23 ? i : i < 100 ? 23 : i % 4) + '.example/' + i
  }))
  const fixture = buildCatalog(undefined, [{ page: 1, collection: { base: '/', rows } }])
  test(fixture)
  fixture.close()
}
