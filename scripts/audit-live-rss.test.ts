import { expect, test } from 'bun:test'
import { analyze } from './audit-live-rss'

const post = {
  title: 'Compiler notes',
  url: 'https://example.org/a',
  summary: '',
  published: '2026-01-01T00:00:00Z',
  source: { name: 'Blog', url: 'https://example.org/', topic: 'Programming' }
}

test('separate sources sharing a name and preserve overlapping evidence without double counting', () => {
  const other = { ...post.source, url: 'https://example.org/blog' }
  const result = analyze([
    post,
    { ...post, url: post.url + '?utm_source=test', source: other },
    { ...post, title: 'Promo codes', url: post.url + '?id=2' },
    { ...post, title: 'Tutorial', url: post.url + '?id=3' }
  ])
  expect(result.sources.map((s) => s.ids)).toEqual([[1, 3, 4], [2]])
  expect(result.sources[0].candidates).toEqual([1, 3])
  expect(result.sources[0].control).toBe(4)
  expect(result.clusters).toEqual([
    { signal: 'sameLink', ids: [1, 2] },
    { signal: 'sameTitle', ids: [1, 2] }
  ])
})
test('reject unusable evidence', () => {
  expect(() => analyze([{ ...post, published: null }])).toThrow()
  expect(() => analyze([{ ...post, url: 'javascript:void(0)' }])).toThrow()
})
