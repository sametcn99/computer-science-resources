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
db.close()
console.log('Verified search ranking, aliases, filters, URL matching and spelling suggestions.')
