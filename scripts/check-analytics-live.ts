// Manual post-release check. This creates public views and one outbound click.
import { chromium, devices, type Page } from 'playwright'
import { expect } from 'bun:test'
import type { Summary } from '../web/app/metrics/schema'

if (!Bun.argv.includes('--record-traffic'))
  throw Error('Pass --record-traffic to run against csbuddy.dev.')
const baseURL = 'https://csbuddy.dev'
const summary = async (): Promise<Summary> => {
  const response = await fetch(baseURL + '/api/analytics/summary', {
    signal: AbortSignal.timeout(10000)
  })
  expect(response.status).toBe(200)
  return response.json()
}
const start = await summary()
expect(start.detailsSince).toBeGreaterThan(0)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: ['--disable-gpu', '--renderer-process-limit=2']
})
try {
  const errors: string[] = []
  const results: string[] = []
  const providers: Record<string, number> = { umami: 0, cloudflare: 0 }
  function monitor(page: Page) {
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => errors.push(e.name))
    page.on('response', (response) => {
      const req = response.request()
      if (req.method() !== 'POST') return
      const url = new URL(response.url())
      if (response.ok()) {
        if (url.hostname === 'umami.sametcc.me') providers.umami++
        if (url.pathname === '/cdn-cgi/rum') providers.cloudflare++
      }
      if (url.origin !== baseURL || !['/api/rss/events', '/api/metrics'].includes(url.pathname))
        return
      if (response.status() !== 204) errors.push('collector HTTP ' + response.status())
      if (url.pathname === '/api/rss/events') {
        if (url.searchParams.get('via') === 'view') results.push(req.headers()['x-view-mode'])
      } else if (req.postDataJSON()?.event === 'page_view') results.push(req.postDataJSON().mode)
    })
  }
  async function visit(page: Page, path: string, link = false) {
    const before = results.length
    if (link) {
      await page
        .locator('a[href="' + path + '"]:visible')
        .first()
        .click()
      await page.waitForURL((url) => url.pathname === path)
    } else {
      const res = await page.goto(path, { waitUntil: 'domcontentloaded' })
      expect(res?.status()).toBe(200)
    }
    for (let n = 0; n < 60 && results.length === before; n++) await page.waitForTimeout(150)
    await page.waitForTimeout(800)
    expect(results.length).toBe(before + 1)
  }
  const desktop = await browser.newPage({
    baseURL,
    viewport: { width: 1380, height: 1100 },
    colorScheme: 'dark'
  })
  monitor(desktop)
  await visit(desktop, '/')
  await visit(desktop, '/resources', true)
  await visit(desktop, '/profile', true)
  await visit(desktop, '/rss')
  const detail = desktop.locator('a[title="Details"][href^="/rss/post/"]:visible').first()
  await detail.waitFor()
  const path = await detail.getAttribute('href')
  if (!path || !/^\/rss\/post\/[0-9a-z]{8,10}-[a-f0-9]{32}$/.test(path))
    throw Error('Article unavailable')
  await visit(desktop, path, true)
  const link = desktop.getByRole('link', { name: 'Read original article' })
  const target = '/go/' + path.split('/').pop() + '?via=detail'
  expect(await link.getAttribute('href')).toBe(target)
  const popup = desktop.waitForEvent('popup')
  const redirect = desktop.context().waitForEvent('response', (r) => r.url() === baseURL + target)
  await link.click()
  expect((await redirect).status()).toBe(302)
  await (await popup).close()
  await desktop.bringToFront()
  await visit(desktop, '/analytics')
  await desktop.getByRole('button', { name: 'Coverage', exact: true }).click()
  const panel = desktop.getByRole('heading', { name: 'Request diagnostics' })
  await panel.waitFor()
  expect(results).toEqual(['document', 'spa', 'spa', 'document', 'document', 'document'])
  const mobile = await browser.newPage({ ...devices['Pixel 7'], baseURL })
  monitor(mobile)
  await mobile.addInitScript(() => {
    Object.defineProperty(URL, 'parse', { value: undefined })
    Object.defineProperty(crypto, 'randomUUID', { value: undefined })
  })
  for (const dest of ['/profile', '/rss', path]) await visit(mobile, dest)
  await mobile.close()
  await desktop.bringToFront()
  await desktop.waitForTimeout(5600)
  await panel.scrollIntoViewIfNeeded()
  if (Bun.env.ANALYTICS_SHOTS)
    await desktop.screenshot({
      path: Bun.env.ANALYTICS_SHOTS + '/csbuddy-diagnostics.png',
      fullPage: true
    })
  const end = await summary()
  const delta = {
    views: end.views - start.views,
    documents: end.documents - start.documents,
    spa: end.spa - start.spa,
    clicks: end.measuredRssClicks - start.measuredRssClicks,
    redirects: end.redirects.counted - start.redirects.counted,
    articles: end.measuredRssViews - start.measuredRssViews,
    success: end.details.successful - start.details.successful
  }
  console.log({ results, delta, providers, errors })
  expect(errors).toEqual([])
  expect(end.from).toBe(start.from)
  for (const [key, n] of Object.entries({
    views: 9,
    documents: 7,
    spa: 2,
    clicks: 1,
    redirects: 1,
    articles: 2,
    success: 7
  }))
    expect(delta[key as keyof typeof delta], key).toBeGreaterThanOrEqual(n)
} finally {
  await browser.close()
}
