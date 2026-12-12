import { all } from '../web/app/catalog'
import { expect } from 'bun:test'
import { chromium } from 'playwright'
import { samplePreview } from '../worker/tests/rss-fixture'

// Run against a production build with the offline server fixture, as in CI.
const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
async function get(path: string, status = 200, headers?: HeadersInit) {
  const response = await fetch(new URL(path, baseURL), { headers })
  expect(response.status, path).toBe(status)
  return response
}
async function revalidate(path: string) {
  const response = await get(path)
  const etag = response.headers.get('etag')
  expect(etag).toBeTruthy()
  const cached = await get(path, 304, { 'If-None-Match': '"other", W/' + etag })
  expect(cached.headers.get('etag')).toBe(etag)
  expect(cached.headers.get('cache-control')).toBe(response.headers.get('cache-control'))
  expect(await cached.text()).toBe('')
  return response
}

const path = '/resource/sqlbolt.com'
const html = await (await get(path)).text()
expect(html).toContain('Publisher &lt;SQL&gt; lessons')
expect(html).toContain('Read &amp; practise')
expect(html).not.toContain('/preview.json')
const hit = await get(path)
expect(hit.headers.get('x-nextjs-cache')).toBe('HIT')
expect(hit.headers.get('cache-control')).toContain('s-maxage=300')
await hit.text()
await get('/resource/unknown-resource-check', 404)
const preview = await revalidate('/preview.json?slug=sqlbolt.com')
expect(preview.headers.get('cache-control')).toContain('s-maxage=86400')
expect(preview.headers.get('x-robots-tag')).toBe('noindex')
expect(await preview.json()).toEqual(samplePreview)
const expanded = await (await get('/api/v1/resources/sqlbolt.com?include=related,preview')).json()
expect(expanded.preview).toEqual(samplePreview)
expect(expanded.related.length).toBeGreaterThan(0)
const absent = await revalidate('/preview.json?slug=www.freecodecamp.org')
expect(absent.headers.get('cache-control')).toBe('public, max-age=300')
expect(await absent.json()).toBeNull()
await get('/preview.json?slug=unknown-resource-check', 404)

const assets: string[] = []
for (const name of ['logo', 'brands']) {
  const legacy = await get('/' + name + '.svg')
  expect(legacy.headers.get('cache-control')).not.toContain('immutable')
  const bytes = await legacy.bytes()
  const hash = Bun.SHA256.hash(bytes, 'hex').slice(0, 16)
  const versioned = '/assets/' + name + '.' + hash + '.svg'
  assets.push(versioned)
  expect(html).toContain(versioned + (name === 'brands' ? '#github' : ''))
  const asset = await get(versioned)
  expect(asset.headers.get('content-type')).toContain('image/svg+xml')
  expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
  expect(await asset.bytes()).toEqual(bytes)
}
const fallback = await revalidate('/site-icon/missing.example')
expect(fallback.headers.get('cache-control')).toBe('public, max-age=3600')
expect(fallback.headers.get('content-type')).toContain('image/svg+xml')

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL })
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/preview.json') requests.push(request.url())
  })
  await page.goto(path, { waitUntil: 'networkidle' })
  const details = page.locator('details.source-preview')
  await details.locator('summary').click()
  expect(await details.locator('strong').isVisible()).toBeTrue()
  expect(await details.locator('strong').textContent()).toBe(samplePreview.title)
  await details.locator('summary').click()
  // A duplicate title and an absent database row both leave the disclosure out.
  for (const slug of ['leetcode.com', 'www.freecodecamp.org']) {
    await page.goto('/resource/' + slug, { waitUntil: 'networkidle' })
    expect(await details.count()).toBe(0)
    const transfers = await page.evaluate((paths) => {
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
      return paths.map(
        (path) => resources.find((entry) => new URL(entry.name).pathname === path)?.transferSize
      )
    }, assets)
    expect(transfers, 'Both versioned SVGs should come from the browser cache').toEqual([0, 0])
  }
  expect(requests).toEqual([])
  const plain = await browser.newPage({ baseURL, javaScriptEnabled: false })
  const { rows } = await (await get('/rss/search.json')).json()
  const publisher = all.find((r) => r.url === rows[0].source.url)!
  const profile = '/resource/' + publisher.slug
  await plain.goto(profile)
  const articles = plain.locator('[aria-labelledby="resource-posts"]')
  expect(await articles.locator('a[href^="/rss/post/"]').count()).toBe(6)
  expect(await articles.locator('a[href^="/rss/post/"]').first().getAttribute('href')).toBe(
    '/rss/post/' + rows[0].articleId
  )
  expect(await articles.locator('a[href^="/rss?"]').getAttribute('href')).toBe(
    '/rss?' + new URLSearchParams({ source: publisher.url })
  )
  expect(await (await get(profile, 200, { Accept: 'text/markdown' })).text()).toContain(
    '/rss/post/' + rows[0].articleId
  )
  await plain.goto(path)
  await plain.locator('details.source-preview summary').press('Enter')
  expect(await plain.locator('details.source-preview strong').isVisible()).toBeTrue()
  console.log(
    'Verified inline, duplicate and missing previews with zero browser preview requests, keyboard access without JS, ETags and zero SVG transfer on repeat visits.'
  )
} finally {
  await browser.close()
}
