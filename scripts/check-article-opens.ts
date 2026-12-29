import { chromium, type Page, type Response } from 'playwright'
import { expect } from 'bun:test'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
if (!['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname))
  throw Error('Use a local fixture')
const browser = await chromium.launch()
try {
  const context = await browser.newContext({
    baseURL,
    serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36'
  })
  context.setDefaultTimeout(12000)
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()
  )
  const redirects: number[] = []
  await context.route('**/go/**', async (route) => {
    const response = await route.fetch({ maxRedirects: 0 })
    redirects.push(response.status())
    await route.fulfill({ contentType: 'text/html', body: '<p>Fixture publisher</p>' })
  })
  const page = await context.newPage()
  const second = await context.newPage()
  const posts = await (await context.request.get('/rss/posts.json')).json()
  const article = posts[3].articleId
  const path = '/rss/post/' + article
  const matches = (via: string) => (res: Response) => {
    const url = new URL(res.url())
    return (
      url.pathname === '/api/rss/events' &&
      url.searchParams.get('via') === via &&
      url.searchParams.get('id') === article
    )
  }
  const visible = (tab: Page) =>
    tab
      .getByRole('status', { name: 'Article activity since publication' })
      .locator('strong')
      .first()
  async function visit(tab: Page) {
    const receipt = tab.waitForResponse(matches('view'))
    await tab.goto(path)
    return await receipt
  }
  // Simultaneous first visits must agree before either tab has stored a response.
  const [first, other] = await Promise.all([visit(page), visit(second)])
  const key = first.request().headers()['x-open-key']
  expect(key).toBeTruthy()
  expect(other.request().headers()['x-open-key']).toBe(key)
  const total = Number(first.headers()['x-article-opens'])
  expect(total).toBeGreaterThan(0)
  expect(other.headers()['x-article-opens']).toBe(String(total))
  async function check(tab: Page) {
    await visible(tab)
      .filter({ hasText: new RegExp('^' + total + '$') })
      .waitFor()
    expect(await visible(tab).textContent()).toBe(String(total))
  }
  await check(page)
  await check(second)
  await second.close()
  const summary = async () => (await context.request.get('/api/analytics/summary')).json()
  const before = await summary()
  const link = page.getByRole('link', { name: 'Read original article' })
  for (const action of ['left', 'middle', 'keyboard'] as const) {
    const receipt = page.waitForResponse(matches('publisher'))
    const popup = context.waitForEvent('page')
    if (action === 'keyboard') await link.press('Enter')
    else await link.click({ button: action })
    const response = await receipt
    expect(response.request().headers()['x-open-key']).toBe(key)
    expect(response.headers()['x-article-opens']).toBe(String(total))
    await (await popup).close()
    await check(page)
  }
  expect(redirects).toEqual([302, 302, 302])
  // The summary cache expires after four seconds. Each delivery and its GET
  // should produce exactly one browser click, even during the open cooldown.
  await page.waitForTimeout(4200)
  const after = await summary()
  expect(after.rssClicks - before.rssClicks).toBe(3)
  expect(after.clicks - before.clicks).toBe(3)
  expect(after.websiteOpens.repeat - before.websiteOpens.repeat).toBeGreaterThanOrEqual(3)
  const reload = page.waitForResponse(matches('view'))
  await page.reload()
  const refreshed = await reload
  expect(refreshed.headers()['x-article-opens']).toBe(String(total))
  expect(refreshed.request().headers()['x-open-key']).toBe(key)
  await check(page)
  const totals = async () => {
    const result = await (await context.request.get('/rss/most-read.json?window=24h')).json()
    return result.rows.find((p: { articleId: string }) => p.articleId === article)?.opens
  }
  expect(await totals()).toBe(total)
  const restricted = await context.newPage()
  await restricted.addInitScript(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === 'csbuddy-recent-opens')
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      original.call(this, name, value)
    }
  })
  await page.evaluate(() => localStorage.removeItem('csbuddy-recent-opens'))
  const blockedView = await visit(restricted)
  const publisher = restricted.waitForResponse(matches('publisher'))
  const popup = context.waitForEvent('page')
  await restricted.getByRole('link', { name: 'Read original article' }).click()
  expect((await publisher).request().headers()['x-open-key']).toBe(
    blockedView.request().headers()['x-open-key']
  )
  await (await popup).close()
  await restricted.close()
  const optedOut = await context.newPage()
  await optedOut.addInitScript(() =>
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true })
  )
  let requests = 0
  optedOut.on('request', (req) => {
    if (req.url().includes('/api/rss/events')) requests++
  })
  await optedOut.goto('/rss/post/' + posts[4].articleId)
  await visible(optedOut).waitFor()
  await optedOut.waitForTimeout(300)
  expect(requests).toBe(0)
  expect(
    await optedOut.evaluate(() => localStorage.getItem('csbuddy-recent-opens') ?? '')
  ).not.toContain(posts[4].articleId)
  await context.close()
  console.log(
    'Verified shared opens in parallel tabs, publisher links, refresh, rankings and opt-out.'
  )
} finally {
  await browser.close()
}
