import { limitQuery } from '../shared/search'
import { readFilters } from '../web/app/rss/filters'
import { expect } from 'bun:test'
import { buildCatalog } from '../web/app/search-db/build'
import { queryCatalog } from '../web/app/search-db/catalog'
import type { Entry } from '../web/app/shared'

function row(name: string, description: string, price = 'free'): Entry {
  const slug = name.toLowerCase().replaceAll(' ', '')
  return {
    name,
    addedAt: '2026-05-16T21:47:34Z',
    description,
    price,
    slug,
    url: 'https://example.org/' + slug,
    category: 'courses',
    topic: 'Programming'
  }
}
const rows = [
  row('Daily', 'LeetCode and Python practice'),
  row('LeetCode', 'Python and JavaScript challenges', 'freemium'),
  row('Google Learn', 'Artificial intelligence, C++ and Java'),
  row('Gophercises', 'Go coding exercises'),
  row('Café', 'C# courses')
]
const db = buildCatalog(
  undefined,
  [{ page: 1, collection: { base: '/', rows } }],
  new Map([['courses', 'Online courses']])
)
const names = (q: string) => queryCatalog(db, q.trim())!.rows.map((r) => r.name)
expect(names('leet code')[0]).toStrictEqual('LeetCode')
expect(names(' PYTHON   free ')).toStrictEqual(['Daily'])
expect(names('free python')).toStrictEqual(names('python free'))
expect(names('python online freemium')).toStrictEqual(['LeetCode'])
expect(names('cafe')).toStrictEqual(['Café'])
expect(names('js')).toStrictEqual(['LeetCode'])
expect(names('java')).toStrictEqual(['Google Learn'])
expect(names('Go')).toStrictEqual(['Gophercises'])
expect(names('ai')).toStrictEqual(['Google Learn'])
expect(names('C++')).toStrictEqual(['Google Learn'])
expect(names('C#')).toStrictEqual(['Café'])
expect(names(rows[1].url)[0]).toBe('LeetCode')
expect(names('leetcdoe')).toStrictEqual([])
expect(queryCatalog(db, 'leetcdoe')?.suggestion).toBe('LeetCode')
expect(queryCatalog(db, 'unknown')?.suggestion).toBe(undefined)
const boundary = 'a'.repeat(199) + '😀'
expect(limitQuery(boundary + 'z')).toBe(boundary)
expect(limitQuery('😀'.repeat(201))).toBe('😀'.repeat(200))
expect(readFilters(new URLSearchParams({ q: '  ' + boundary + '  ' })).query).toBe(boundary)

// Grouped filtered results must follow the flat SQL order, including partial and replaced ranks.
for (const rank of [undefined, JSON.stringify([rows[1].url]), JSON.stringify([rows[0].url])]) {
  for (const [term, price, sort] of [
    ['python', 'all', '0'],
    ['', 'free', '1'],
    ['', 'all', '2'],
    ['leetcdoe', 'all', '0']
  ]) {
    const flat = queryCatalog(db, term, '/', price, sort, 1, false, false, false, rank)!
    const grouped = queryCatalog(db, term, '/', price, sort, 100, false, false, true, rank)!
    expect(grouped.rows).toEqual(flat.rows)
    expect(grouped.total).toBe(flat.total)
    expect(grouped.page).toBe(1)
    expect(grouped.suggestion).toBe(flat.suggestion)
    expect(grouped.stacks).toEqual(flat.total > 1 ? { 0: flat.total } : {})
  }
}
db.close()
console.log('Verified search ranking, aliases, filters, URL matching and spelling suggestions.')
