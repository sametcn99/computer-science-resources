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
const descriptions = new Set()
const listed = new Set()
const details = new Map()
const related = new Map()
const sitemapUrls = new Set(urls.map((url) => url.href))
function host(url) {
  return new URL(url).hostname.replace(/^www\./, '')
}
const aliases = new Map()
for (const row of searchIndex.filter((r) => r.canonicalSlug)) {
  const from = urls[0].origin + '/resource/' + row.slug
  const to = urls[0].origin + '/resource/' + row.canonicalSlug
  assert(!sitemapUrls.has(from) && sitemapUrls.has(to), from)
  aliases.set(from, to)
}
for (const url of [...urls, ...Array.from(aliases.keys(), (link) => new URL(link))]) {
  const html = await get(url.pathname)
  const head = html.split('</head>')[0]
  function meta(key) {
    const tags = [
      ...head.matchAll(new RegExp('<meta (?:property|name)="' + key + '" content="([^"]+)"', 'g'))
    ]
    assert.equal(tags.length, 1, url.pathname + ' ' + key)
    return tags[0][1]
  }
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, url.pathname)
  assert.equal((head.match(/<link rel="canonical"/g) ?? []).length, 1, url.pathname)
  const canonical = head.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  const target = aliases.get(url.href) ?? url.href
  assert.equal(new URL(canonical).href, target, url.pathname)
  assert.equal(new URL(meta('og:url')).href, target, url.pathname)
  assert.match(meta('robots'), /max-image-preview:large/)
  for (const [, href] of head.matchAll(/<link rel="(?:prev|next)" href="([^"]+)"/g))
    assert(sitemapUrls.has(new URL(href).href), href)
  assert(!/<meta name="robots" content="[^"]*noindex/.test(html), url.pathname)
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
  assert(title && !titles.has(title), url.pathname)
  titles.add(title)
  const description = meta('description')
  assert(!descriptions.has(description), 'Repeated description on ' + url.pathname)
  descriptions.add(description)
  for (const prefix of ['og:', 'twitter:']) {
    assert.equal(meta(prefix + 'title'), title, url.pathname)
    assert.equal(meta(prefix + 'description'), description, url.pathname)
  }
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1])
  assert.equal(schema.url, target, url.pathname)
  assert.equal(schema.isPartOf['@type'], 'WebSite')
  assert.equal(schema.primaryImageOfPage.url, meta('og:image'))
  if (url.pathname !== '/') {
    const crumbs = schema.breadcrumb.itemListElement
    assert.equal(crumbs.at(-1).item, target, url.pathname)
    for (const [i, crumb] of crumbs.entries()) assert.equal(crumb.position, i + 1)
  }
  if (url.pathname === '/rss') {
    assert.equal(schema['@type'], 'CollectionPage')
    const posts = JSON.parse(await get('/rss/posts.json'))
    assert(posts.length && new Set(posts.map((post) => post.url)).size === posts.length)
    assert.deepEqual(
      schema.mainEntity.itemListElement.map((item) => item.url),
      posts.slice(0, 24).map((post) => post.url)
    )
    assert(html.includes('target="_blank" rel="noopener noreferrer"'))
    continue
  }
  // Each card must lead to a page with an indexable canonical destination.
  const links = Array.from(
    html.matchAll(/<h[23]><a href="(\/resource\/[^"]+)"/g),
    (m) => url.origin + m[1]
  )
  for (const link of links) assert(sitemapUrls.has(aliases.get(link) ?? link), link)
  if (url.pathname.startsWith('/resource/')) {
    assert.equal(schema['@type'], 'ItemPage')
    assert.equal(schema.mainEntity['@type'], 'LearningResource')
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
const home = await get('/')
const footer = home.match(/<footer id="archive-footer" tabindex="-1">(.*?)<\/footer>/s)?.[1]
assert(footer, 'Missing server-rendered footer')
for (const category of categories)
  assert(footer.includes('href="/resources/' + category.id + '"'), category.id)
for (const [, href] of footer.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) {
  if (href === '/sitemap.xml' || href === '/llms.txt') await get(href)
  else assert(sitemapUrls.has(new URL(href, urls[0]).href), href)
}
const sidebar = home.match(/<aside>(.*?)<\/aside>/s)?.[1]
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
