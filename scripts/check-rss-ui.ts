import { expect } from 'bun:test'
import { chromium } from 'playwright'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 940 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.goto('/rss')
  const cards = page.locator('.rss .card')
  const first = cards.first()
  const results = page.locator('.rss .results')
  const button = (name: string) => page.locator('.rss').getByRole('button', { name, exact: true })
  const view = (name: string) => page.getByRole('radio', { name, exact: true })
  await button('Load more').waitFor()
  const feed = await page.request.get('/rss/posts.json')
  expect(feed.ok()).toBeTruthy()
  const rssCount = (await feed.json()).length
  expect(await page.locator('aside a[href="/rss"] span').innerText()).toBe(String(rssCount))
  expect(await cards.count()).toBe(24)
  expect(await view('Grid view').getAttribute('aria-checked')).toBe('true')
  await button('Load more').click()
  expect(await cards.count()).toBe(48)
  const href = await first.locator('a').getAttribute('href')
  if (!href) throw new Error('Missing article link')
  const title = await first.locator('h2').innerText()
  const search = page.getByRole('searchbox')
  await search.fill('missing-post-0x783ac9')
  await page.getByText('No matching posts').waitFor()
  await search.fill(title.slice(0, 25))
  expect(await first.locator('a').getAttribute('href')).toBe(href)
  await search.clear()
  await view('Grid view').press('ArrowRight')
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('aria-label') === 'List view'
  )
  await page.keyboard.press('Space')
  await page.locator('.rss .results[data-view="list"]').waitFor()
  expect((await cards.locator('p').count()) > 0).toBeTruthy()
  const listBox = await first.boundingBox()
  if (!listBox) throw new Error('Expected listBox')
  await view('Compact view').click()
  expect(await results.getAttribute('data-view')).toBe('compact')
  expect(await cards.locator('p').count()).toBe(0)
  const compactBox = await first.boundingBox()
  expect(compactBox && compactBox.height < listBox.height).toBeTruthy()
  await first.locator('.bookmark').click()
  await page.context().route('https://**/*', (route) => route.fulfill({ body: 'Article' }))
  const popup = page.waitForEvent('popup')
  await first.locator('a').click()
  const article = await popup
  await article.waitForLoadState()
  expect(article.url()).toBe(href)
  await article.close()
  await page.reload()
  await button('Load more').waitFor()
  await page.locator('.rss .results[data-view="compact"]').waitFor()
  await button('Saved').click()
  expect(await cards.count()).toBe(1)
  expect(await first.getAttribute('data-read')).toBe('true')
  await first.locator('.rss-toggle').click()
  expect(await first.getAttribute('data-read')).toBe('false')
  await view('List view').click()
  await button('Unread').click()
  await page.getByLabel('Source', { exact: true }).selectOption({ index: 1 })
  const source = await first.locator('strong').innerText()
  expect(
    (await cards.locator('strong').allInnerTexts()).every((name) => name === source)
  ).toBeTruthy()
  await button('Mark all as read').click()
  await page.getByText('No matching posts').waitFor()
  await page.getByLabel('Source', { exact: true }).selectOption({ index: 0 })
  await button('All').click()
  await page.getByLabel('Topic', { exact: true }).selectOption({ index: 1 })
  const topic = await page.locator('.rss-options select:nth-child(2) option:checked').innerText()
  expect((await cards.count()) > 0).toBeTruthy()
  expect(
    (await cards.locator('.details span').allInnerTexts()).every((name) => name === topic)
  ).toBeTruthy()
  await page.getByLabel('Topic', { exact: true }).selectOption({ index: 0 })
  await page.getByLabel('Sort posts').selectOption('old')
  const dates = await cards
    .locator('time')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('datetime')))
  expect(dates).toStrictEqual([...dates].sort())
  for (const [width, columns] of [
    [1440, 3],
    [820, 2],
    [390, 1],
    [320, 1]
  ]) {
    await page.setViewportSize({ width, height: 850 })
    for (const [name, expected] of [
      ['Grid view', columns],
      ['List view', 1],
      ['Compact view', 1]
    ] as const) {
      await view(name).click()
      expect(
        await results.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
      ).toBe(expected)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${name} at ${width}px`
      ).toBeTruthy()
    }
  }
  await page.getByLabel('Open navigation').click()
  const mobileCount = page.getByRole('dialog').locator('a[href="/rss"] span')
  expect(await mobileCount.innerText()).toBe(String(rssCount))
  // Older saved articles must survive even when the live feed is unavailable.
  await page.route('**/rss/reader.json', (route) => route.abort(), { times: 1 })
  await page.reload()
  await button('Retry').waitFor()
  expect(await cards.count()).toBe(24)
  await button('Retry').click()
  await button('Load more').waitFor()
  await page.route('**/rss/reader.json', (route) =>
    route.fulfill({ json: { sources: [], posts: [] } })
  )
  await page.reload()
  await page.getByText('No posts yet').waitFor()
  await button('Saved').click()
  expect(await first.locator('a').getAttribute('href')).toBe(href)
  await first.locator('.bookmark').click()
  await page.getByText('No saved posts yet').waitFor()
  expect(errors).toStrictEqual([])
  console.log(
    'Verified RSS reader navigation, filters, external links, persistence and responsive layouts.'
  )
} finally {
  await browser.close()
}
