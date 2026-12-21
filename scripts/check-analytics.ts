import { chromium } from 'playwright'
import { expect } from 'bun:test'
const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
if (!['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname))
  throw Error('Use a local fixture')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    baseURL,
    serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36',
    viewport: { width: 1440, height: 970 }
  })
  page.setDefaultTimeout(7500)
  const errors: string[] = []
  const sent: string[] = []
  const statuses: number[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    const req = res.request()
    const u = new URL(req.url())
    if (u.pathname === '/api/metrics' || u.pathname === '/api/rss/events') {
      statuses.push(res.status())
      sent.push(u.pathname + u.search + ' ' + (req.postData() ?? ''))
    }
  })
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url())
    if (u.origin === baseURL) return route.continue()
    if (u.pathname === '/script.js')
      return route.fulfill({
        contentType: 'application/javascript',
        body: 'window.views=[];window.umami={track:fn=>window.views.push(fn({}))}'
      })
    return route.abort()
  })
  async function check(path: string) {
    await page.waitForFunction(
      (expected) =>
        (window as Window & { views?: { url: string }[] }).views?.at(-1)?.url === expected,
      baseURL + path
    )
    await page.waitForTimeout(300)
    const views = await page.evaluate(
      () => (window as Window & { views?: { url: string }[] }).views
    )
    console.log(
      path,
      views?.map((x) => x.url),
      statuses
    )
    expect(views?.at(-1)?.url).toBe(baseURL + path)
    expect(JSON.stringify(views)).not.toContain('SensitiveMarker')
  }
  const entry = await page.goto('/profile?secret=SensitiveMarker#item=SensitiveMarker')
  expect(entry?.headers()['referrer-policy']).toBe('strict-origin')
  const referrer = page.waitForRequest((r) => new URL(r.url()).pathname === '/cdn-cgi/rum')
  await page.route('**/cdn-cgi/rum', (r) => r.fulfill({ status: 204 }))
  await page.evaluate(() => navigator.sendBeacon('/cdn-cgi/rum', 'test'))
  expect((await referrer).headers().referer).toBe(new URL(baseURL).origin + '/')

  await check('/profile')
  await page.locator('a[href="/resources"]:visible').first().click()
  await page.waitForURL('**/resources')
  await check('/resources')
  await page.locator('a[href="/profile"]:visible').first().click()
  await page.waitForURL('**/profile')
  await check('/profile')
  await page.goBack()
  await check('/resources')
  await page.goto('/resource/leetcode.com')
  await check('/resource/leetcode.com')
  await page.goto('/rss?q=SensitiveMarker#SensitiveMarker')
  await check('/rss')
  const posts = await (await page.request.get('/rss/posts.json')).json()
  for (const post of posts.slice(0, 2)) {
    const path = '/rss/post/' + post.articleId
    await page.goto(path)
    await check(path)
  }
  expect(sent.join()).not.toContain('SensitiveMarker')
  expect(sent.filter((s) => s.includes('via=view'))).toHaveLength(2)
  expect(sent.filter((s) => s.includes('page_view'))).toHaveLength(6)
  expect(statuses.every((s) => s === 204)).toBe(true)
  // Re-deliver a real view, exercise an opt-out and reject invalid input on both endpoints.
  const body = JSON.parse(
    sent
      .find((s) => s.includes('page_view'))!
      .split(' ')
      .slice(1)
      .join(' ')
  )
  const headers = { origin: baseURL, 'sec-fetch-site': 'same-origin' }
  const retry = await page.request.post('/api/metrics', { headers, data: body })
  expect(retry.status()).toBe(204)
  expect(
    (
      await page.request.post('/api/metrics', { headers: { ...headers, dnt: '1' }, data: body })
    ).status()
  ).toBe(204)
  for (const endpoint of ['/api/metrics', '/api/rss/events']) {
    expect((await page.request.post(endpoint, { headers, data: {} })).status()).toBe(400)
  }
  await page.route('**/script.js', (r) => r.abort())
  await page.goto('/analytics')
  await page.getByText('Publisher clicks', { exact: true }).first().waitFor()
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 940 })
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (Bun.env.ANALYTICS_SHOTS)
      await page.screenshot({ path: Bun.env.ANALYTICS_SHOTS + '/' + width + '.png' })
  }
  await page.getByRole('button', { name: 'Coverage', exact: true }).click()
  await page.getByRole('heading', { name: 'Event delivery' }).waitFor()
  await page.getByRole('heading', { name: 'RSS redirects' }).waitFor()
  const refresh = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/analytics/summary'
  )
  const data = await (await refresh).json()
  expect(data.html).toBeGreaterThanOrEqual(5)
  expect(data.documents).toBeGreaterThanOrEqual(5)
  expect(data.views).toBeGreaterThan(data.documents)
  expect(data.delivery.duplicate).toBeGreaterThanOrEqual(1)
  expect(data.delivery.filtered).toBeGreaterThanOrEqual(1)
  expect(data.delivery.rejected).toBeGreaterThanOrEqual(2)
  expect(data.delivery.accepted).toBeGreaterThanOrEqual(9)
  expect(data.daily.reduce((n: number, d: { html: number }) => n + d.html, 0)).toBe(data.html)
  expect(JSON.stringify(data)).not.toContain('SensitiveMarker')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (data.measuredRssViews < 20)
    expect(await page.getByText(/per 100 article views/).count()).toBe(0)
  if (Bun.env.ANALYTICS_SHOTS) {
    await page.screenshot({
      path: Bun.env.ANALYTICS_SHOTS + '/mobile-coverage.png',
      fullPage: true
    })
    await page.setViewportSize({ width: 1440, height: 1250 })
    await page.screenshot({ path: Bun.env.ANALYTICS_SHOTS + '/coverage.png' })
  }
  await page.getByRole('button', { name: 'Page views', exact: true }).click()
  for (const tab of ['Traffic', 'Devices', 'Content', 'Engagement', 'Overview', '30D', 'Custom'])
    await page.getByRole('button', { name: tab, exact: true }).first().click()
  expect(errors).toEqual([])
  expect(sent.filter((s) => s.includes('page_view'))).toHaveLength(7)
  console.log(
    'Verified native delivery, Umami masking, RSS transitions, blocked tracker, coverage, delivery outcomes and responsive panel.'
  )
} finally {
  await browser.close()
}
