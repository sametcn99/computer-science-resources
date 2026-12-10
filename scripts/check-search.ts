import { expect } from 'bun:test'
import { createSearchIndex, searchRows, suggestName } from '../app/search'
import type { Entry } from '../app/shared'

function row(name: string, description: string, price = 'free'): Entry {
  const slug = name.toLowerCase().replaceAll(' ', '')
  return {
    name,
    description,
    price,
    slug,
    url: 'https://example.org/' + slug,
    category: 'courses',
    topic: 'Programming'
  }
}
const index = createSearchIndex(
  [
    row('Daily', 'LeetCode and Python practice'),
    row('LeetCode', 'Python and JavaScript challenges', 'freemium'),
    row('Google Learn', 'Artificial intelligence, C++ and Java'),
    row('Gophercises', 'Go coding exercises'),
    row('Café', 'C# courses')
  ],
  [{ id: 'courses', name: 'Online courses', count: 5 }]
)
const names = (q: string) => searchRows(index, q).map((r) => r.name)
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
expect(names(index[1].row.url)[0]).toBe('LeetCode')
expect(names('leetcdoe')).toStrictEqual([])
expect(suggestName(index, 'leetcdoe')).toBe('LeetCode')
expect(suggestName(index, 'unknown')).toBe(undefined)
console.log('Verified search ranking, aliases, filters, URL matching and spelling suggestions.')
