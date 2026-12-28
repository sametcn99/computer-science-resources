import { openDisplay, closeDisplay } from './rss-controls'
import { deadline } from '../shared/rss/links'
import { expect } from 'bun:test'
import { chromium } from 'playwright'
import {
  sections,
  pages,
  legacyPages,
  all,
  summaries,
  searchTitles,
  detailMetadata
} from '../shared/catalog'
import { pageSize, pagePath } from '../shared/resources'
import moves from '../data/resource-moves.json'
import { revisions } from '../shared/page-revisions'
import { pageDates } from '../shared/runtime/page-dates'
import { origin } from '../web/app/shared'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const get = (path: string, accept = 'text/html') =>
  fetch(new URL(path, baseURL), { headers: { accept }, redirect: 'manual' })
for (const move of moves) {
  const response = await get('/resource/' + move.fromSlug + '?ref=test')
  expect(response.status, move.previous).toBe(308)
  expect(response.headers.get('location')).toBe('/resource/' + move.toSlug + '?ref=test')
}
for (const [path, entry] of pages) {
  if (!entry.collection.rows.length || path === entry.canonical) continue
  const destination = pages.get(entry.canonical)!
  expect(destination.canonical).toBe(entry.canonical)
  expect(destination.page).toBe(entry.page)
  expect(destination.collection.rows.map((r) => r.url)).toEqual(
    entry.collection.rows.map((r) => r.url)
  )
  const html = await (await get(path)).text()
  expect(html, path).toContain('rel="canonical" href="' + origin + entry.canonical + '"')
}
for (const path of ['/', '/resources', '/resource/leetcode.com']) {
  for (const accept of ['text/html', 'text/markdown', 'text/html', 'text/markdown']) {
    const response = await get(path, accept)
    expect(response.headers.get('content-type')).toStartWith(accept)
    if (accept === 'text/markdown') {
      expect(response.headers.get('vary')).toMatch(/\bAccept\b/i)
      expect(response.headers.get('cache-control')).toContain('no-store')
      expect(response.headers.get('x-robots-tag')).toBe('noindex')
    } else {
      expect(response.headers.get('x-robots-tag')).toBeNull()
      expect(response.headers.get('cdn-cache-control'), path).toContain('no-store')
      expect(
        new URL((await response.text()).match(/rel="canonical" href="([^"]+)"/)![1]).href
      ).toBe(origin + path)
    }
  }
}
const oldPage = await get('/resources/interactive/sql-practice?page=3&utm_source=test')
expect(oldPage.status).toBe(308)
const target = new URL(oldPage.headers.get('location')!, baseURL)
expect(target.pathname + target.search).toBe(
  '/resources/interactive/sql-practice/page/3?utm_source=test'
)
const filtered = await get('/?q=sql&page=2')
expect(filtered.status).toBe(308)
const archive = new URL(filtered.headers.get('location')!, baseURL)
expect(archive.pathname + archive.search).toBe('/resources?q=sql&page=2')
expect((await get('/resources?q=sql&page=2')).status).toBe(200)
for (const path of ['/llms.txt', '/llms-full.txt', '/openapi.json']) {
  expect((await get(path)).headers.get('x-robots-tag'), path).toContain('noindex')
}
for (const [path, personal, listed] of [
  ['/resources?q=sql', true, false],
  ['/resources?saved=1', true, false],
  ['/resources/interactive/sql-practice?q=joins', true, false],
  ['/resources?sort=3', false, false],
  ['/rss?view=most-read', false, false],
  ['/resources?utm_source=check', false, true],
  ['/resources?saved=0&q=%20', false, true],
  ['/resources', false, true]
] as const) {
  const response = await get(path)
  expect(response.status, path).toBe(200)
  const html = await response.text()
  expect(response.headers.get('x-robots-tag')?.includes('noindex') ?? false, path).toBe(personal)
  expect(html.includes('rel="canonical"'), path).toBe(!personal)
  const data = JSON.parse(
    html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? 'null'
  )
  expect(data?.['@type'], path).toBe('CollectionPage')
  expect(!!data.mainEntity, path).toBe(listed)
}
const robots = await get('/robots.txt', 'text/plain')
expect(robots.headers.get('cache-control')).toContain('no-store')
expect(robots.headers.get('cdn-cache-control')).toBe('no-store')
const directives = (await robots.text()).split('\n')
for (const path of ['/sitemap.xml', '/rss/sitemap.xml']) {
  expect(directives).toContain('Sitemap: ' + origin + path)
}
const xml = await (await get('/sitemap.xml')).text()
const rssMap = await get('/rss/sitemap.xml', 'application/xml')
expect(rssMap.status).toBe(200)
expect(rssMap.headers.get('cache-control')).toContain('no-store')
const indexed = [...(await rssMap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (m) => new URL(m[1])
)
expect(indexed).toHaveLength(1)
const [{ pathname }] = indexed
expect(indexed[0].origin).toBe(origin)
expect(xml).not.toContain('/rss/post/')
const expires = deadline(pathname.split('/').at(-1)!)
const detailResponse = await get(pathname)
expect(detailResponse.status).toBe(200)
expect(detailResponse.headers.get('x-robots-tag')).toBeNull()
const html = await detailResponse.text()
expect(html).toContain('name="robots" content="index, follow"')
expect(html).toContain(
  'name="googlebot" content="unavailable_after:' + new Date(expires).toISOString() + '"'
)
expect(html).toContain('rel="canonical" href="' + origin + pathname + '"')
const schema = JSON.parse(
  html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1] ?? 'null'
)
expect(schema['@type']).toBe('WebPage')
expect(schema.expires).toBe(new Date(expires).toISOString())
expect(schema.mainEntity.url).toBe('https://example.org/articles/1')
expect(schema.breadcrumb.itemListElement.at(-1).item).toBe(origin + pathname)
expect(schema.relatedLink.length).toBeGreaterThanOrEqual(2)
expect(html).toContain('Related concepts')
expect(html).toContain('Practice this topic')
expect(html).toContain('Learn this topic')
const gone = await get('/rss/post/' + (Date.now() - 1000).toString(36) + '-' + '0'.repeat(32))
expect(gone.status).toBe(410)
expect(gone.headers.get('x-robots-tag')).toBe('noindex')
const thin = (await (await get('/rss/posts.json')).json()).find(
  (p: { url: string }) => p.url === 'https://example.org/articles/0'
)
expect(await (await get('/rss/post/' + thin.articleId)).text()).toContain(
  'name="robots" content="noindex, follow"'
)
const hashes = revisions(all, pages, summaries, searchTitles, detailMetadata)
const expected = pageDates(hashes)
const dated = xml.split('<url>').filter((item) => item.includes('<lastmod>'))
expect(dated.length).toBe(expected.size)
for (const item of dated) {
  const path = new URL(item.match(/<loc>([^<]+)/)![1]).pathname
  const date = expected.get(path === '/resources' ? '/' : path)
  expect(date, path).toBeDefined()
  expect(item, path).toContain('<lastmod>' + date)
}
const landing = await (await get('/')).text()
expect(landing).toContain('href="/resources/interactive/sql-practice/free"')
expect(landing).toContain('href="/resources?q=SQL&amp;price=free"')
const blogs = '/resources/articles-research/personal-blogs'
for (const topic of ['mobile', 'ai', 'web', 'databases']) {
  const path = blogs + '/' + topic
  const { collection } = pages.get(path)!
  const first = await (await get(path)).text()
  const next = await (await get(path + '/page/2')).text()
  const subject = Bun.escapeHTML(collection.searchTitle!)
  expect(first).toContain('<title>' + subject)
  expect(next).toContain('<title>' + subject + ' – Page 2')
  expect(first).toContain('aria-label="Practice path"')
  expect(next).not.toContain('aria-label="Practice path"')
}
const blogIndex = await (await get(blogs)).text()
expect(blogIndex).toContain('href="/docs/reader#export-followed-publishers-as-opml"')
const sqlTopic = await (await get('/resources/interactive/sql-practice')).text()
expect(sqlTopic).toContain('href="/resources/interactive/sql-practice/free"')
expect(sqlTopic).toContain('href="/resource/datalemur.com"')
const paid = await (await get('/resources/interactive/sql-practice/paid')).text()
expect(paid).toContain('aria-label="Compare access options"')
expect(paid).toContain('href="/resources/interactive/sql-practice/free"')
const freeCount = pages.get('/resources/interactive/sql-practice/free')!.collection.rows.length
expect(paid.replaceAll('<!-- -->', '')).toContain(
  'Free SQL &amp; Database Practice (' + freeCount + ')'
)
expect(await (await get('/resources')).text()).toContain('href="/resources/page/51"')
const guide = await (await get('/resource/sqlbolt.com')).text()
expect(guide).toContain('href="/resource/sqlzoo.net"')
expect(guide).toContain('href="/resource/pgexercises.com"')
expect(guide).toContain('Try this exercise')
expect(guide).toContain(
  'name="csbuddy-revision" content="' + hashes.get('/resource/sqlbolt.com') + '"'
)
const coverage = await (await get('/about/coverage.json')).json()
const expectedTopics = sections.flatMap((section) =>
  section.topics.flatMap((topic) => [topic, ...(topic.subtopics ?? [])])
)
expect(coverage.length).toBe(expectedTopics.length)
const about = await (await get('/about')).text()
for (const row of coverage) {
  expect(about.split('href="' + row.path + '"').length).toBeGreaterThanOrEqual(3)
  expect(row.free + row.freemium + row.paid).toBe(pages.get(row.path)!.collection.rows.length)
}
const browser = await chromium.launch()
try {
  const newPage = () =>
    browser.newPage({
      baseURL,
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce'
    })
  const rss = await newPage()
  rss.setDefaultTimeout(12000)
  const rssErrors: string[] = []
  rss.on('pageerror', (error) => {
    rssErrors.push(error.message)
  })
  for (const path of ['/rss', pathname]) {
    const response = await rss.goto(path)
    const cache = response
      ?.headers()
      ['cache-control']?.split(',')
      .map((v) => v.trim())
    for (const directive of ['private', 'no-store', 'no-transform'])
      expect(cache, path).toContain(directive)
    expect(await response!.text()).toContain('editor@example.org')
    if (path === '/rss') {
      await openDisplay(rss)
      const toggle = rss.getByRole('switch', { name: 'Stack by source' })
      if ((await toggle.getAttribute('aria-checked')) === 'true') await toggle.click()
      await closeDisplay(rss)
    }
    await rss.locator('main p').filter({ hasText: 'editor@example.org' }).first().waitFor()
    await rss.locator('.header-search a[href="/agents"]').click()
    await rss.waitForURL('**/agents')
  }
  await rss.close()
  expect(rssErrors).toEqual([])
  // The reader and archive share a persistent stacking preference.
  const p = await newPage()
  p.setDefaultTimeout(12000)
  const sql = '/resources/interactive/sql-practice'
  async function verify(path: string) {
    await p.waitForURL((url) => url.pathname === path && !url.search)
    await p.locator('.results[aria-busy=false]').waitFor()
    const { collection, page, window } = pages.get(path === '/resources' ? '/' : path)!
    const expected = collection.rows
      .slice(window.start, window.end)
      .map((r) => '/resource/' + r.slug)
    const canonical = origin + path
    await p.waitForFunction(
      (expected) =>
        document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href === expected,
      canonical
    )
    const data = await p.evaluate(() => ({
      cards: Array.from(document.querySelectorAll('.results .card h2 a'), (a) =>
        a.getAttribute('href')
      ),
      schema: JSON.parse(
        document.querySelector('script[type="application/ld+json"]')!.textContent!
      ),
      heading: document.querySelector('h1')!.textContent,
      overflow: document.documentElement.scrollWidth > innerWidth
    }))
    expect(data.cards, path).toEqual(expected)
    expect(await p.locator('.results > li').count(), path).toBe(
      expected.length - Object.values(window.stacks).reduce((sum, n) => sum + n - 1, 0)
    )
    expect(data.schema.url).toBe(canonical)
    expect(
      data.schema.mainEntity.itemListElement.map((r: { url: string }) => new URL(r.url).pathname)
    ).toEqual(expected)
    expect(data.overflow, path).toBe(false)
    if (page > 1) {
      expect(await p.title()).toContain('Page ' + page)
      expect(data.heading).toContain('Page ' + page)
      expect(await p.getByLabel('Previous page').getAttribute('href')).toBe(
        pagePath(collection.base === '/' ? '/resources' : collection.base, page - 1)
      )
    }
    if (window.end < collection.rows.length)
      expect(await p.getByLabel('Next page').getAttribute('href')).toBe(
        pagePath(collection.base, page + 1)
      )
  }
  const last = pages.get('/')!.window.pageCount
  for (const path of [
    '/resources',
    '/resources/page/2',
    pagePath('/', Math.ceil(last / 2)),
    pagePath('/', last),
    '/resources/articles-research/research-archives',
    '/resources/articles-research/research-archives/page/8',
    sql,
    sql + '/free',
    sql + '/page/2'
  ]) {
    await p.goto(path)
    await verify(path)
  }
  const oldLast = Math.ceil(all.length / pageSize)
  if (last < oldLast) {
    const oldPath = pagePath('/', oldLast)
    const response = await get(oldPath)
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(legacyPages.get(oldPath)!)
  }
  expect((await get(pagePath('/', oldLast + 1))).status).toBe(404)
  await p.getByLabel('Next page').click()
  await verify(sql + '/page/3')
  await p.reload()
  await verify(sql + '/page/3')
  await p.getByLabel('Previous page').click()
  await verify(sql + '/page/2')
  await p.goto('/resources/articles-research/research-archives/page/8')
  const group = p.locator('details:has([data-compact-member])').first()
  const firstMember = await group.locator('h2 a').first().getAttribute('href')
  expect(firstMember).toStartWith('/resource/')
  await group.locator('summary').click()
  await p.locator('.results details[open] .card:not([data-compact-member]) h2 a').first().waitFor()
  expect(await p.locator('.results details[open] .card h2 a').first().getAttribute('href')).toBe(
    firstMember
  )
  await p.goto('/resources?q=sql')
  const search = p.locator('input[type=search]').first()
  async function checkState(privateList: boolean) {
    await p.waitForFunction((personal) => {
      const data = JSON.parse(
        document.querySelector('script[type="application/ld+json"]')!.textContent!
      )
      return (
        document.querySelectorAll('meta[name=robots]').length === 1 &&
        document
          .querySelector<HTMLMetaElement>('meta[name=robots]')!
          .content.includes('noindex') === personal &&
        document.querySelectorAll('link[rel=canonical]').length === Number(!personal) &&
        !!data.mainEntity !== personal
      )
    }, privateList)
  }
  await checkState(true)
  await search.fill('')
  await checkState(false)
  await search.fill('python')
  await checkState(true)
  await p.goBack()
  await checkState(false)
  console.log(
    'Verified canonical pagination, hydration, schema, redirects and content negotiation.'
  )
} finally {
  await browser.close()
}
