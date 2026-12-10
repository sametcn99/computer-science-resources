import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const baseURL = process.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 940 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.goto('/rss')
  const cards = page.locator('.rss .card')
  const first = cards.first()
  const results = page.locator('.rss .results')
  const button = (name) => page.locator('.rss').getByRole('button', { name, exact: true })
  const view = (name) => page.getByRole('radio', { name, exact: true })
  await button('Load more').waitFor()
  assert.equal(await cards.count(), 24)
  assert.equal(await view('Grid view').getAttribute('aria-checked'), 'true')
  await button('Load more').click()
  assert.equal(await cards.count(), 48)
  const href = await first.locator('a').getAttribute('href')
  const title = await first.locator('h2').innerText()
  const search = page.getByRole('searchbox')
  await search.fill('missing-post-0x783ac9')
  await page.getByText('No matching posts').waitFor()
  await search.fill(title.slice(0, 25))
  assert.equal(await first.locator('a').getAttribute('href'), href)
  await search.clear()
  await view('Grid view').press('ArrowRight')
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('aria-label') === 'List view'
  )
  await page.keyboard.press('Space')
  await page.locator('.rss .results[data-view="list"]').waitFor()
  assert((await cards.locator('p').count()) > 0)
  const listHeight = (await first.boundingBox()).height
  await view('Compact view').click()
  assert.equal(await results.getAttribute('data-view'), 'compact')
  assert.equal(await cards.locator('p').count(), 0)
  assert((await first.boundingBox()).height < listHeight)
  await first.locator('.bookmark').click()
  await page.context().route('https://**/*', (route) => route.fulfill({ body: 'Article' }))
  const popup = page.waitForEvent('popup')
  await first.locator('a').click()
  const article = await popup
  await article.waitForLoadState()
  assert.equal(article.url(), href)
  await article.close()
  await page.reload()
  await button('Load more').waitFor()
  await page.locator('.rss .results[data-view="compact"]').waitFor()
  await button('Saved').click()
  assert.equal(await cards.count(), 1)
  assert.equal(await first.getAttribute('data-read'), 'true')
  await first.locator('.rss-toggle').click()
  assert.equal(await first.getAttribute('data-read'), 'false')
  await view('List view').click()
  await button('Unread').click()
  await page.getByLabel('Source', { exact: true }).selectOption({ index: 1 })
  const source = await first.locator('strong').innerText()
  assert((await cards.locator('strong').allInnerTexts()).every((name) => name === source))
  await button('Mark all as read').click()
  await page.getByText('No matching posts').waitFor()
  await page.getByLabel('Source', { exact: true }).selectOption({ index: 0 })
  await button('All').click()
  await page.getByLabel('Topic', { exact: true }).selectOption({ index: 1 })
  const topic = await page.locator('.rss-options select:nth-child(2) option:checked').innerText()
  assert((await cards.count()) > 0)
  assert((await cards.locator('.details span').allInnerTexts()).every((name) => name === topic))
  await page.getByLabel('Topic', { exact: true }).selectOption({ index: 0 })
  await page.getByLabel('Sort posts').selectOption('old')
  const dates = await cards.locator('time').evaluateAll((nodes) => nodes.map((n) => n.dateTime))
  assert.deepEqual(dates, [...dates].sort())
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
    ]) {
      await view(name).click()
      assert.equal(
        await results.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
        expected
      )
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${name} at ${width}px`
      )
    }
  }
  await page.getByLabel('Open navigation').click()
  await page.getByRole('dialog').getByRole('link', { name: 'RSS Feed' }).waitFor()
  // Older saved articles must survive even when the live feed is unavailable.
  await page.route('**/rss/posts.json', (route) => route.abort(), { times: 1 })
  await page.reload()
  await button('Retry').waitFor()
  assert.equal(await cards.count(), 24)
  await button('Retry').click()
  await button('Load more').waitFor()
  await page.route('**/rss/posts.json', (route) => route.fulfill({ json: [] }))
  await page.reload()
  await page.getByText('No posts yet').waitFor()
  await button('Saved').click()
  assert.equal(await first.locator('a').getAttribute('href'), href)
  await first.locator('.bookmark').click()
  await page.getByText('No saved posts yet').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Verified RSS reader navigation, filters, external links, persistence and responsive layouts.'
  )
} finally {
  await browser.close()
}
