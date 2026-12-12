import { expect } from 'bun:test'
import { all, categories, pages } from '../shared/catalog'
import { rankResources, rankingSignals as createSignals } from '../shared/catalog-ranking'
import { registeredDomain } from '../shared/domains'
import type { Entry } from '../shared/resources'

function resource(url: string): Entry {
  return {
    url,
    addedAt: '2026-05-16T21:47:34Z',
    name: url,
    description: '',
    slug: url,
    price: 'free',
    category: '',
    topic: ''
  }
}

const urls = Array.from({ length: 40 }, (_, i) => resource('https://resource-' + i + '.invalid/'))
const rankingSignals = createSignals(
  new Map([
    ['github.com', 10],
    ['mit.edu', 77]
  ]),
  new Map([
    ['github.com', 98],
    ['mit.edu', 88]
  ])
)
expect(rankResources(urls, rankingSignals)).toEqual(urls)
const known = resource('https://github.com/learning/repository')
expect(rankingSignals(known.url).trancoRank).toBeDefined()
expect(rankingSignals(known.url).openPageScore).toBeDefined()
const mixed = urls.with(8, known)
const sorted = rankResources(mixed, rankingSignals)
expect(sorted.indexOf(known)).toBeLessThan(mixed.indexOf(known))
expect(sorted.indexOf(known)).toBeGreaterThan(-1)
expect(rankResources([urls[0], known], rankingSignals)).toEqual([urls[0], known])
expect(rankingSignals(urls[0].url)).toEqual({ trancoRank: undefined, openPageScore: undefined })
expect(rankingSignals('https://unlisted-catalog-example.mit.edu/')).toEqual(
  rankingSignals('https://mit.edu/')
)
expect(registeredDomain('example.github.io')).toBe('example.github.io')

const unique = new Set(
  categories.flatMap((category) =>
    category.topics.flatMap((topic) => topic.rows.map(({ url }) => url))
  )
)
expect(new Set(all.map(({ url }) => url))).toEqual(unique)
expect(all).toHaveLength(unique.size)
for (const { collection, page } of pages.values()) {
  if (!collection.price || page !== 1) continue
  const { rows } = pages.get(collection.base.slice(0, -(collection.price.length + 1)))!.collection
  expect(collection.rows).toEqual(rows.filter(({ price }) => price === collection.price))
}
console.log(
  'Verified blended ranking, editorial fallback, domain matching and stable price filters.'
)
