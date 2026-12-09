import assert from 'node:assert/strict'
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
assert.deepEqual(names('leet code')[0], 'LeetCode')
assert.deepEqual(names(' PYTHON   free '), ['Daily'])
assert.deepEqual(names('free python'), names('python free'))
assert.deepEqual(names('python online freemium'), ['LeetCode'])
assert.deepEqual(names('cafe'), ['Café'])
assert.deepEqual(names('js'), ['LeetCode'])
assert.deepEqual(names('java'), ['Google Learn'])
assert.deepEqual(names('Go'), ['Gophercises'])
assert.deepEqual(names('ai'), ['Google Learn'])
assert.deepEqual(names('C++'), ['Google Learn'])
assert.deepEqual(names('C#'), ['Café'])
assert.equal(names(index[1].row.url)[0], 'LeetCode')
assert.deepEqual(names('leetcdoe'), [])
assert.equal(suggestName(index, 'leetcdoe'), 'LeetCode')
assert.equal(suggestName(index, 'unknown'), undefined)
console.log('Verified search ranking, aliases, filters, URL matching and spelling suggestions.')
