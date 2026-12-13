import { expect } from 'bun:test'
import { chromium, type Page, type Route } from 'playwright'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
const previewDir = Bun.env.LOADING_PREVIEWS

async function hold(page: Page, path: string) {
  const match = (url: URL) => url.pathname === path
  const gate = Promise.withResolvers<void>()
  const intercept = async (route: Route) => {
    await gate.promise
    await route.continue()
  }
  await page.route(match, intercept)
  return () => gate.resolve()
}

try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce'
  })
  page.setDefaultTimeout(10000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  const screen = (name: string) => page.locator('[data-loading-screen="' + name + '"]')
  const results = page.locator('.skeleton-results')
  const heading = page.locator('main h1')
  const savePreview = async (name: string) => {
    if (previewDir) await page.screenshot({ path: previewDir + '/' + name + '.png' })
  }
  async function checkScreen(name: string) {
    await screen(name).waitFor()
    expect(await heading.isVisible()).toBe(false)
    expect(await page.locator('header').isVisible()).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(
      await screen(name)
        .locator('.skeleton')
        .first()
        .evaluate((el) => getComputedStyle(el).animationName)
    ).toBe('none')
    await savePreview(name)
  }

  await page.goto('/resources')
  const category = '/resources/interactive'
  const releaseCategory = await hold(page, category)
  await page.locator('aside a[href="' + category + '"]').click()
  await checkScreen('archive')
  releaseCategory()
  await page.waitForURL((url) => url.pathname === category)
  await heading.waitFor()
  await screen('archive').waitFor({ state: 'detached' })

  const resourceLink = page.locator('main .results .card:visible h2 a').first()
  const resource = await resourceLink.getAttribute('href')
  if (!resource) throw new Error('Resource link missing')
  const releaseResource = await hold(page, resource)
  await resourceLink.click()
  await checkScreen('resource')
  releaseResource()
  await page.waitForURL((url) => url.pathname === resource)
  await page.locator('.profile h1').waitFor()

  const releaseSuggestions = await hold(page, '/suggestions.json')
  await page.getByRole('combobox').fill('python')
  await page.locator('.quick-search .skeleton-option').first().waitFor()
  releaseSuggestions()
  await page.getByRole('option').first().waitFor()
  await page.getByRole('combobox').press('Escape')

  await page.setViewportSize({ width: 390, height: 844 })
  // RSS navigation crosses a document boundary. Delay the feed request inside the new page.
  const rssDocument = page.waitForRequest(
    (r) => r.isNavigationRequest() && new URL(r.url()).pathname === '/rss'
  )
  const releaseFeed = await hold(page, '/rss/search.json')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /RSS Feed/ })
    .click()
  expect((await rssDocument).resourceType()).toBe('document')
  await page.getByRole('heading', { name: 'RSS Feed' }).waitFor()
  // Wait for the reader to take over the server-rendered, expandable publisher groups.
  await page.locator('.feed-results .stack-members').first().waitFor({ state: 'detached' })
  await page.getByRole('switch', { name: 'Stack by source' }).click()
  await page.waitForFunction(
    () => document.querySelectorAll('.rss .card[data-post-url]').length === 23
  )
  expect(await page.locator('.rss .card[data-post-url]').count()).toBe(23)
  await page.getByRole('radio', { name: 'Compact view' }).click()
  await page.getByRole('searchbox').fill('python')
  await page.waitForURL('**/rss?q=python')
  await results.waitFor()
  expect(await results.getAttribute('data-skeleton-feed')).toBe('compact')
  await savePreview('rss-filter')
  releaseFeed()
  await results.waitFor({ state: 'detached' })
  await page.locator('.rss .card[data-post-url]').first().waitFor()

  await page.goto('/resources')
  await page.getByRole('radio', { name: 'List view' }).click()
  const releaseSearch = await hold(page, '/collection-search.json')
  await page.getByRole('searchbox').fill('python')
  await page.waitForURL('**/resources?q=python')
  await results.waitFor()
  expect(await results.evaluate((list) => list.classList.contains('list'))).toBe(true)
  releaseSearch()
  await results.waitFor({ state: 'detached' })
  await page.locator('main .results .card:visible').first().waitFor()

  await page.goto('/resources')
  await page.locator('main .results .card:visible .bookmark').first().click()
  const releaseSaved = await hold(page, '/collection-search.json')
  await page.getByRole('button', { name: 'Saved', exact: true }).click()
  await page.waitForURL('**/resources?saved=1')
  await page.locator('.results .bookmark[aria-pressed=true]').waitFor()
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('cs-resources')!)
    delete state.state.snapshots
    localStorage.setItem('cs-resources', JSON.stringify(state))
  })
  await page.reload()
  await page.waitForURL('**/resources?saved=1')
  await results.waitFor()
  expect(await page.getByText('No saved resources yet').count()).toBe(0)
  releaseSaved()
  await results.waitFor({ state: 'detached' })
  await page.locator('.results .bookmark[aria-pressed=true]').waitFor()

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/resources')
  const releaseAbandoned = await hold(page, category)
  await page.locator('aside a[href="' + category + '"]').click()
  await screen('archive').waitFor()
  await page.locator('aside a[href="/rss"]').click()
  await page.getByRole('heading', { name: 'RSS Feed' }).waitFor()
  await screen('archive').waitFor({ state: 'detached' })
  releaseAbandoned()

  const staticPage = await browser.newPage({ baseURL, javaScriptEnabled: false })
  await staticPage.goto('/saved')
  const fallback = staticPage.locator('main noscript p')
  expect(await fallback.isVisible()).toBe(true)
  expect(await fallback.textContent()).toBe(
    'Enable JavaScript to filter by resources saved in this browser.'
  )
  expect(await staticPage.locator('.skeleton-results').isVisible()).toBe(false)
  await staticPage.goto('/rss')
  expect(await staticPage.locator('.feed-results > ul > li:not(.feed-sponsor)').count()).toBe(23)
  expect(await staticPage.locator('.rss .card[data-post-url]').count()).toBeGreaterThanOrEqual(23)
  expect(await staticPage.locator('.rss-more-skeleton').isVisible()).toBe(false)
  await staticPage.close()

  expect(errors).toStrictEqual([])
  console.log('Verified route, search, saved resources, and RSS skeletons with delayed responses.')
} finally {
  await browser.close()
}
