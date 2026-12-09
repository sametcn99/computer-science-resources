import assert from 'node:assert/strict'
import { validateSummaries } from './catalog-validation.mjs'
import { readCatalog } from '../data/catalog.ts'

const base = process.env.SITE_URL ?? 'http://127.0.0.1:3000'
const categories = readCatalog()
async function get(path) {
  const response = await fetch(new URL(path, base))
  assert.equal(response.status, 200, path)
  return response.text()
}

const sitemap = await get('/sitemap.xml')
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => new URL(match[1]))
assert(urls.length > 0)
assert.equal(new Set(urls.map((u) => u.href)).size, urls.length)
assert((await get('/robots.txt')).includes(urls[0].origin + '/sitemap.xml'))
const searchIndex = JSON.parse(await get('/search-index.json'))
const summaries = validateSummaries(
  categories.flatMap((category) => category.subcategories.flatMap((topic) => topic.resources))
)
assert.deepEqual(new Set(searchIndex.map((row) => row.url)), new Set(summaries.keys()))
assert.equal(searchIndex.length, summaries.size)
assert(
  searchIndex.every((row) => !('summary' in row)),
  'Search index includes full summaries'
)
const iconsByUrl = new Map(searchIndex.map((row) => [row.url, row.icon]))
const titles = new Set()
const listed = new Set()
const details = new Map()
const related = new Map()
const sitemapUrls = new Set(urls.map((url) => url.href))
function host(url) {
  return new URL(url).hostname.replace(/^www\./, '')
}
for (const url of urls) {
  const html = await get(url.pathname)
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  assert.equal(new URL(canonical).href, url.href, url.pathname)
  assert(!/<meta name="robots" content="[^"]*noindex/.test(html), url.pathname)
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
  assert(title && !titles.has(title), url.pathname)
  titles.add(title)
  assert(html.includes('<meta name="description" content="'), url.pathname)
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1])
  // Each card must link to an indexable detail page even without JavaScript.
  const links = Array.from(
    html.matchAll(/<h[23]><a href="(\/resource\/[^"]+)"/g),
    (m) => url.origin + m[1]
  )
  for (const link of links) assert(sitemapUrls.has(link), link)
  if (url.pathname.startsWith('/resource/')) {
    assert.equal(schema['@type'], 'ItemPage')
    assert.equal(schema.mainEntity['@type'], 'LearningResource')
    assert.equal(schema.url, url.href)
    assert.equal(schema.mainEntity.description, summaries.get(schema.mainEntity.url), url.pathname)
    const original = html.match(/<a class="add" href="([^"]+)" target="_blank"/)?.[1]
    assert.equal(
      original
        ?.replaceAll('&amp;', '&')
        .replaceAll('&#x27;', "'")
        .replaceAll('&quot;', '"')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>'),
      schema.mainEntity.url,
      url.pathname
    )
    assert.deepEqual(links, schema.relatedLink)
    assert(links.length <= 6 && !links.includes(url.href), url.pathname)
    const icon = iconsByUrl.get(schema.mainEntity.url)
    if (icon) assert(html.includes('src="/favicons/' + icon + '.webp"'), url.pathname)
    details.set(url.href, schema.mainEntity.url)
    related.set(url.href, links)
    continue
  }
  assert.equal(schema['@type'], 'CollectionPage')
  assert(schema.mainEntity.itemListElement.length > 0)
  assert.deepEqual(
    links,
    schema.mainEntity.itemListElement.map((item) => item.url),
    url.pathname
  )
  if (url.pathname === '/' || url.pathname.startsWith('/resources/page/')) {
    for (const item of schema.mainEntity.itemListElement) {
      assert(!listed.has(item.url), item.url)
      listed.add(item.url)
    }
  }
}
async function checkPicks(path, resources) {
  const html = await get(path)
  const picks = Array.from(html.matchAll(/<a class="pick-link" href="([^"]+)"/g), (m) =>
    details.get(urls[0].origin + m[1])
  )
  assert(picks.length <= 5, path)
  for (const pick of picks) assert(resources.has(pick), path + ' contains unrelated pick ' + pick)
  assert.equal(new Set(picks.map(host)).size, picks.length, path)
  return picks.length
}
const sidebar = (await get('/')).match(/<aside>(.*?)<\/aside>/s)?.[1]
assert(sidebar, 'Missing resource navigation')
const expected = new Set()
await get('/resources/')
for (const category of categories) {
  const path = '/resources/' + category.id + '/'
  const categoryResources = new Set(
    category.subcategories.flatMap((t) => t.resources.map((r) => r.url))
  )
  await checkPicks(path, categoryResources)
  for (const topic of category.subcategories) {
    assert(
      sidebar.includes('href="' + path + topic.id + '"'),
      'Missing sidebar link for ' + topic.id
    )
    for (const r of topic.resources) expected.add(r.url)
    await checkPicks(path + topic.id, new Set(topic.resources.map((r) => r.url)))
    for (const suffix of ['free/', 'freemium/', 'paid/']) await get(path + topic.id + '/' + suffix)
  }
}
assert((await checkPicks('/', expected)) > 0, 'Missing popular picks')
assert.deepEqual(listed, new Set(details.keys()))
assert.equal(details.size, expected.size)
assert.deepEqual(new Set(details.values()), expected)
for (const [page, links] of related) {
  const hosts = [page, ...links].map((link) => host(details.get(link)))
  assert.equal(new Set(hosts).size, hosts.length, page)
}
assert.equal((await fetch(new URL('/resource/nonexistent-for-test', base))).status, 404)
assert((await get('/saved')).includes('noindex'))
assert.equal((await fetch(new URL('/resources/unknown-category-for-test', base))).status, 404)
console.log(
  `Verified ${urls.length} sitemap pages, ${listed.size} unique links, popular picks and legacy routes.`
)
