import { expect } from 'bun:test'
import { facets } from '../shared/catalog-facets'
import { validFacets } from '../shared/resource-facets'
import { all, legacyPages, pages, summaries } from '../web/app/catalog'
import { pageSize, type Entry } from '../web/app/shared'
import { maxPageRows, sourcePage, sourceRuns } from '../shared/source-runs'
import type { Post } from '../shared/rss/posts'

const base = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
async function get(path: string, status = 200) {
  const response = await fetch(new URL(path, base))
  expect(response.status, path).toBe(status)
  return status === 200 ? response.json() : null
}
const catalog = '/collection-search.json?'
const feed = '/rss/search.json?'
// Crossing either limit keeps the exact raw order, including a split run.
for (const length of [2, pageSize - 1, pageSize, 95, 96, 97, 288, 665]) {
  for (const prefix of [0, pageSize - 1, pageSize]) {
    const urls = Array.from({ length: prefix }, (_, i) => 'https://' + i + '.example.org/')
    urls.push(...Array.from({ length }, (_, i) => 'https://example.org/' + i))
    let offset = 0
    for (let page = 1; ; page++) {
      const win = sourcePage(urls, page, pageSize)
      expect(win.start).toBe(offset)
      expect(win.end - win.start).toBeLessThanOrEqual(maxPageRows)
      if (!prefix) expect(win.pageCount).toBe(Math.ceil(length / maxPageRows))
      offset = win.end
      if (page === win.pageCount) break
    }
    expect(offset).toBe(urls.length)
  }
}
// Verify every public collection, including topic, price and alias routes.
const offsets = new Map<string, number>()
for (const [path, { collection, window }] of pages) {
  const { start, end, stacks } = window
  expect(start, path).toBe(offsets.get(collection.base) ?? 0)
  offsets.set(collection.base, end)
  const hidden = Object.values(stacks).reduce((sum, n) => sum + n - 1, 0)
  expect(end - start, path).toBeLessThanOrEqual(maxPageRows)
  expect(end - start - hidden, path).toBeLessThanOrEqual(pageSize)
  if (end < collection.rows.length && end - start < maxPageRows)
    expect(end - start - hidden, path).toBe(pageSize)
}
for (const [path, end] of offsets) expect(end, path).toBe(pages.get(path)!.collection.rows.length)
for (const [oldPath, destination] of legacyPages) {
  const row = (Number(oldPath.split('/').at(-1)) - 1) * pageSize
  const { window } = pages.get(destination === '/resources' ? '/' : destination)!
  expect(window.start, oldPath).toBeLessThanOrEqual(row)
  expect(window.end, oldPath).toBeGreaterThan(row)
}
for (const [path, { collection, page }] of pages) {
  if (page !== 1) continue
  const data = await get(catalog + new URLSearchParams({ collection: path, page: '2' }))
  const offset = collection.rows.length > pageSize ? pageSize : 0
  expect(data.total).toBe(collection.rows.length)
  expect(data.rows).toEqual(
    collection.rows.slice(offset, offset + pageSize).map((r) => ({
      ...r,
      labels: facets(r, summaries.get(r.url))
    }))
  )
}
const available: string[] = await get(catalog + 'mode=facets')
expect(available.length).toBe(new Set(available).size)
expect(available.every((tag) => validFacets.has(tag))).toBeTrue()
expect(available).toContain('Browser')
const scopedTags: string[] = await get(
  catalog +
    new URLSearchParams({ mode: 'facets', collection: '/resources/interactive/sql-practice' })
)
expect(scopedTags.toSorted()).toEqual(
  [
    ...new Set(
      pages
        .get('/resources/interactive/sql-practice')!
        .collection.rows.flatMap((row) => facets(row, summaries.get(row.url)))
    )
  ].sort()
)
await get(catalog + 'tag=unknown', 400)
// Virtual runs remain whole. Numbered stacks use page-local run lengths.
for (const scope of [
  '/resources/interactive/coding-exercises',
  '/resources/courses/video-courses'
]) {
  for (const sort of ['0', '1']) {
    const query = catalog + new URLSearchParams({ collection: scope, sort })
    const flat: [number, string][] = await get(query + '&mode=keys')
    const urls = flat.map(([, url]) => url)
    const runs = sourceRuns(urls)
    expect(await get(query + '&mode=runs')).toEqual(runs)
    if (sort === '0') expect(urls).toEqual(pages.get(scope)!.collection.rows.map(({ url }) => url))
    const seen: string[] = []
    for (let page = 1; ; page++) {
      const data = await get(query + '&mode=stacked&page=' + page)
      const collapsed = new Map(sourceRuns(data.rows.map((r: Entry) => r.url)))
      expect(data.rows.length).toBeLessThanOrEqual(maxPageRows)
      let visible = 0
      for (let i = 0; i < data.rows.length; ) {
        const length = collapsed.get(i)
        expect(data.stacks[i]).toBe(length)
        i += length ?? 1
        expect(i).toBeLessThanOrEqual(data.rows.length)
        visible++
      }
      seen.push(...data.rows.map((r: Entry) => r.url))
      expect(visible).toBeLessThanOrEqual(pageSize)
      if (seen.length < urls.length && data.rows.length < maxPageRows)
        expect(visible).toBe(pageSize)
      if (page === data.pageCount) break
    }
    expect(seen).toEqual(urls)
  }
}
const python = await get(catalog + 'q=python&price=free&sort=1')
const second = await get(catalog + 'q=python&price=free&sort=1&page=2')
const combined: Entry[] = [...python.rows, ...second.rows]
expect(new Set(combined.map((r) => r.url)).size).toBe(48)
expect(combined.every((r) => r.price === 'free')).toBe(true)
expect(combined).toEqual(combined.toSorted((a, b) => a.name.localeCompare(b.name, 'en')))
expect((await get(catalog + 'q=leet%20code')).rows[0].name).toBe('LeetCode')
expect((await get(catalog + 'q=leetcdoe')).suggestion).toBe('LeetCode')
expect((await get(catalog + 'q=k8s')).total).toBeGreaterThan(0)
expect((await get(catalog + 'q=C%2B%2B')).total).toBeGreaterThan(0)
expect((await get(catalog + 'q=C%23')).total).toBeGreaterThan(0)
expect((await get(catalog + 'page=999999')).rows.at(-1).url).toBe(all.at(-1)!.url)
expect((await get('/suggestions.json?q=python')).length).toBe(5)
const related = await get('/related.json?slug=leetcode.com&page=2')
expect(related.rows.length).toBe(6)
expect(related.rows.every((r: Entry) => r.slug !== 'leetcode.com')).toBe(true)
for (const path of [
  catalog + 'page=0',
  catalog + 'sort=7',
  catalog + 'q=' + 'a'.repeat(201),
  feed + 'after=-1',
  feed + 'sort=x',
  feed + 'pick=' + Array(25).fill(1).join(',')
])
  await get(path, 400)
await get(feed + 'version=expired', 409)
await get(catalog + 'collection=missing', 404)
const { version, count, initial } = await get(feed + 'mode=initial')
const posts: Post[] = await get('/rss/posts.json')
expect(initial).toEqual(posts.slice(0, pageSize))
let after = 0
const urls: string[] = []
do {
  const result = await get(feed + 'version=' + version + '&after=' + after)
  expect(result.total).toBe(count)
  expect(result.rows.length).toBeLessThanOrEqual(pageSize)
  urls.push(...result.rows.map((p: Post) => p.url))
  if (!result.next) break
  expect(result.next).toBeGreaterThan(after)
  after = result.next
} while (after < count)
expect(urls).toEqual(posts.map((p) => p.url))
for (const sort of ['new', 'old']) {
  const groupedPosts: Post[] = []
  let cursor = 0
  let lastSource = ''
  do {
    const batch = await get(
      feed + new URLSearchParams({ version, stack: '1', sort, after: String(cursor) })
    )
    expect(batch.rows[0].source.url).not.toBe(lastSource)
    const groups = batch.rows.filter(
      (post: Post, i: number) => post.source.url !== batch.rows[i - 1]?.source.url
    ).length
    if (batch.next !== null) {
      expect(groups).toBe(pageSize)
      expect(batch.next).toBeGreaterThan(cursor)
    } else expect(groups).toBeLessThanOrEqual(pageSize)
    lastSource = batch.rows.at(-1).source.url
    groupedPosts.push(...batch.rows)
    cursor = batch.next
  } while (cursor)
  // Oldest-first preserves publication order for ties and puts legacy undated posts last.
  const expected =
    sort === 'new'
      ? posts
      : posts.toSorted((a, b) => (a.published ?? '9999').localeCompare(b.published ?? '9999'))
  expect(groupedPosts).toEqual(expected)
}
const old = await get(feed + 'sort=old')
expect(old.rows[0].published).toBe(posts.filter((p) => p.published).at(-1)!.published)
const publisher = posts[0].source
const filtered = await get(
  feed + new URLSearchParams({ source: publisher.url, topic: publisher.topic })
)
expect(filtered.total).toBe(posts.filter((p) => p.source.url === publisher.url).length)
const combinedFilters = new URLSearchParams({ since: posts[49].published! })
const sources = [...new Set(posts.map((post) => post.source.url))].slice(0, 2)
const topics = [...new Set(posts.map((post) => post.source.topic))]
for (const source of sources) combinedFilters.append('source', source)
for (const topic of topics) combinedFilters.append('topic', topic)
const expectedPosts = posts.filter(
  (post) =>
    sources.includes(post.source.url) &&
    topics.includes(post.source.topic) &&
    post.published &&
    post.published >= combinedFilters.get('since')!
)
const scoped = await get(feed + combinedFilters)
expect(scoped.total).toBe(expectedPosts.length)
expect(scoped.rows).toEqual(expectedPosts.slice(0, pageSize))
const scopedKeys = await get(feed + combinedFilters + '&mode=keys')
expect(scopedKeys.map(([, url]: [number, string]) => url)).toEqual(
  expectedPosts.map((post) => post.url)
)
await get(feed + 'since=not-a-date', 400)
await get(feed + Array(13).fill('source=x').join('&'), 400)
const keys = await get(feed + 'mode=keys&q=python')
const pick = keys.slice(0, 3).map(([id]: [number]) => id)
expect((await get(feed + 'pick=' + pick.join(','))).rows.map((p: Post) => p.url)).toEqual(
  keys.slice(0, 3).map(([, url]: [number, string]) => url)
)
console.log(
  'Verified collection scopes, filters, ranking, suggestions, related pages and all',
  urls.length,
  'RSS positions.'
)
