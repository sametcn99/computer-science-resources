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
  for (const endpoint of ['/api/metrics', '/api/rss/events']) {
    const result = await page.request.post(endpoint, {
      headers: { origin: 'null', 'user-agent': 'meta-webindexer/1.1' },
      data: body
    })
    expect(result.status()).toBe(403)
  }
  for (const extra of [
    { 'user-agent': 'meta-webindexer/1.1' },
    { 'user-agent': 'HeadlessChrome/142' },
    { purpose: 'prefetch' }
  ] as Record<string, string>[]) {
    const result = await page.request.post('/api/metrics', {
      headers: { ...headers, ...extra },
      data: { ...body, eventId: crypto.randomUUID() }
    })
    expect(result.status()).toBe(204)
  }
  const mobile = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 12; CUBOT X30 Build/TEST; wv) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36'
  })
  mobile.setDefaultTimeout(7500)
  mobile.on('pageerror', (e) => errors.push(e.message))
  await mobile.addInitScript(() => {
    Object.defineProperty(URL, 'parse', { value: undefined })
    Object.defineProperty(crypto, 'randomUUID', { value: undefined })
    Object.defineProperty(AbortSignal, 'any', { value: undefined })
  })
  await mobile.route('**/*', (r) =>
    new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()
  )
  const ids = new Set<string>()
  for (const dest of ['/profile', '/rss', '/rss/post/' + posts[0].articleId]) {
    const receipt = mobile.waitForResponse((r) => {
      const req = r.request()
      const url = new URL(r.url())
      return (
        (url.pathname === '/api/metrics' && req.postDataJSON().event === 'page_view') ||
        (url.pathname === '/api/rss/events' && url.searchParams.get('via') === 'view')
      )
    })
    await mobile.goto(dest)
    const response = await receipt
    expect(response.status()).toBe(204)
    const req = response.request()
    const id = req.headers()['x-event-id'] ?? req.postDataJSON().eventId
    expect(id).toMatch(/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/)
    ids.add(id)
  }
  expect(ids.size).toBe(3)
  const missing = await mobile.goto('/resource/no-such-test-resource-0000')
  expect(missing?.status()).toBe(404)
  await mobile.close()
  await page.route('**/script.js', (r) => r.abort())
  await page.goto('/analytics')
  await page.getByText('Publisher clicks', { exact: true }).first().waitFor()
  for (const width of [1440, 1024, 768, 390, 320, 375]) {
    await page.setViewportSize({ width, height: 940 })
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (Bun.env.ANALYTICS_SHOTS)
      await page.screenshot({ path: Bun.env.ANALYTICS_SHOTS + '/' + width + '.png' })
  }
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chart = page.getByRole('slider', { name: 'Inspect activity' })
  const metric = page.getByRole('combobox', { name: 'Chart metric' })
  await chart.press('Home')
  expect(await chart.inputValue()).toBe('0')
  await chart.press('ArrowRight')
  expect(await chart.inputValue()).toBe('1')
  await chart.press('End')
  expect(await chart.inputValue()).toBe('6')
  await button('Publishers').click()
  await page.getByRole('heading', { name: 'Publisher traffic quality' }).waitFor()
  await metric.selectOption('redirects')
  expect(new URL(page.url()).searchParams.get('metric')).toBe('redirects')
  await page.getByText('Unknown source', { exact: true }).waitFor()
  await page.getByText('Repeat website opens', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Coverage', exact: true }).click()
  await page.getByRole('heading', { name: 'Event delivery' }).waitFor()
  await page.getByRole('heading', { name: 'RSS redirects' }).waitFor()
  await chart.press('Home')
  const refresh = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/analytics/summary'
  )
  const data = await (await refresh).json()
  expect(await chart.evaluate((el) => el === document.activeElement)).toBe(true)
  expect(await chart.inputValue()).toBe('0')
  expect(data.html).toBeGreaterThanOrEqual(5)
  expect(data.documents).toBeGreaterThanOrEqual(5)
  expect(data.views).toBeGreaterThan(data.documents)
  expect(data.spa).toBeGreaterThanOrEqual(2)
  expect(data.details.nullOrigin).toBeGreaterThanOrEqual(2)
  expect(data.details.crawlerRejections).toBeGreaterThanOrEqual(2)
  expect(data.details.filteredCrawler).toBeGreaterThanOrEqual(1)
  expect(data.details.filteredAutomation).toBeGreaterThanOrEqual(1)
  expect(data.details.filteredPrefetch).toBeGreaterThanOrEqual(1)
  expect(data.details.candidates).toBeGreaterThanOrEqual(9)
  expect(data.documents).toBeGreaterThanOrEqual(9)
  if (Bun.semver.satisfies(Bun.version, '>=1.5.0')) {
    expect(data.details.successful).toBeGreaterThanOrEqual(9)
    expect(data.details.clientError).toBeGreaterThanOrEqual(1)
  }
  await page.getByRole('heading', { name: 'Request diagnostics' }).waitFor()
  await page.getByRole('heading', { name: 'Document responses' }).waitFor()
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
  await metric.selectOption('views')
  for (const tab of ['Traffic', 'Devices', 'Content', 'Engagement']) await button(tab).click()
  await button('30D').click()
  await chart.waitFor()
  await chart.press('Home')
  expect(await chart.getAttribute('aria-valuetext')).toContain('No data')
  await button('Custom').click()
  const from = page.getByLabel('From (UTC)')
  const to = page.getByLabel('To (UTC)')
  await from.fill(data.to)
  await to.fill(data.from)
  await page.getByText(/end date must be/).waitFor()
  expect(await button('Apply').isDisabled()).toBe(true)
  await button('Last complete week').click()
  expect(new Date(await from.inputValue()).getUTCDay()).toBe(1)
  expect(new Date(await to.inputValue()).getUTCDay()).toBe(0)
  expect(new URL(page.url()).searchParams.get('days')).toBe('30')
  await from.fill(data.to)
  await to.fill(data.to)
  await button('Apply').click()
  await page.getByText('Hourly figures').first().waitFor()
  expect(new URL(page.url()).searchParams.get('from')).toBe(data.to)
  await button('7D').click()
  await chart.waitFor()
  await metric.selectOption('clicks')
  await page.getByRole('combobox', { name: 'Rank content by views' }).selectOption('posts')
  const saved = new URL(page.url())
  expect(saved.searchParams.get('rank')).toBe('posts')
  expect(saved.searchParams.get('tab')).toBe('engagement')
  expect(saved.searchParams.get('metric')).toBe('clicks')
  let outage = true
  await page.route('**/api/analytics/summary?*', (r) =>
    outage ? r.fulfill({ status: 503 }) : r.continue()
  )
  await page.getByText(/Update failed/).waitFor({ timeout: 12000 })
  expect(await chart.isVisible()).toBe(true)
  await button('90D').click()
  await page.getByText(/Analytics unavailable/).waitFor()
  expect(await chart.count()).toBe(0)
  outage = false
  await button('Retry now').click()
  await chart.waitFor()
  await chart.press('End')
  expect(await chart.inputValue()).toBe('89')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(errors).toEqual([])
  expect(sent.filter((s) => s.includes('page_view'))).toHaveLength(7)
  console.log(
    'Verified native delivery, Umami masking, RSS transitions, blocked tracker, coverage, delivery outcomes and responsive panel.'
  )
} finally {
  await browser.close()
}
