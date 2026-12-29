import { expect } from 'bun:test'
import { chromium } from 'playwright'
import { displayClick, openDisplay, closeDisplay } from './rss-controls'
import { pageSize } from '../web/app/shared'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1400, height: 800 },
    reducedMotion: 'reduce'
  })
  const errors: string[] = []
  page.setDefaultTimeout(10000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource'))
      errors.push(message.text().slice(0, 300))
  })
  const mode = page.getByRole('switch', { name: 'Infinite scroll' })
  const cards = page.locator('.results .card')
  const first = page.locator('.card[aria-posinset="1"]')
  const search = page.getByRole('searchbox')
  const positions = () =>
    cards.evaluateAll((nodes) => {
      const header = document.querySelector('header')!.getBoundingClientRect().bottom
      return nodes
        .filter((node) => {
          const rect = node.getBoundingClientRect()
          return rect.bottom > header && rect.top < innerHeight
        })
        .map((node) => Number(node.getAttribute('aria-posinset')))
    })
  async function checkWindow() {
    await page.waitForFunction(() => {
      const list = document.querySelector('.virtual-results')
      if (!list?.children.length) return false
      const gap = parseFloat(getComputedStyle(list).rowGap)
      return Array.from(list.children).every((row, i, rows) => {
        if (
          !i ||
          Number(row.getAttribute('data-index')) !==
            Number(rows[i - 1].getAttribute('data-index')) + 1
        )
          return true
        const distance =
          row.getBoundingClientRect().top - rows[i - 1].getBoundingClientRect().bottom
        return Math.abs(distance - gap) < 1
      })
    })
    // Geometry can settle while a newly requested window still contains loading placeholders.
    await cards.first().waitFor({ state: 'attached' })
    const indices = await cards.evaluateAll((nodes) =>
      nodes.map((node) => Number(node.getAttribute('aria-posinset')))
    )
    expect(indices.length > 0 && indices.length < 70, 'DOM size stays bounded').toBeTruthy()
    expect(new Set(indices).size).toBe(indices.length)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBeTruthy()
  }
  async function jumpToEnd(total: number) {
    const requested: number[] = []
    const onRequest = (request: import('playwright').Request) => {
      const url = new URL(request.url())
      if (url.pathname === '/collection-search.json')
        requested.push(Number(url.searchParams.get('page')))
    }
    page.on('request', onRequest)
    try {
      await page.keyboard.press('End')
      await page.locator('.card[aria-posinset="' + total + '"]').waitFor()
      await page.waitForFunction(() => {
        const footer = document.querySelector('footer')!.getBoundingClientRect()
        return footer.top < innerHeight && footer.bottom > 0
      })
      const lastPage = Math.ceil(total / pageSize)
      expect(requested, 'End requests only the last pages').toContain(lastPage)
      expect(requested.filter((n) => n < lastPage - 2 || n > lastPage)).toEqual([])
      await checkWindow()
    } finally {
      page.off('request', onRequest)
    }
  }
  async function deepScroll(y: number) {
    await page.evaluate((y) => window.scrollTo(0, y), y)
    await page.waitForFunction(
      () =>
        Number(
          document.querySelector<HTMLElement>('.virtual-results ul:last-child')?.dataset.index
        ) > 40
    )
    await checkWindow()
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.virtual-results .card')].some((card) => {
        const rect = card.getBoundingClientRect()
        return rect.bottom > 120 && rect.top < innerHeight
      })
    )
    const visible = await positions()
    expect(visible.length > 0 && visible[0] > 24).toBeTruthy()
    return visible[0]
  }

  const staticPage = await browser.newPage({ baseURL, javaScriptEnabled: false })
  await staticPage.goto('/resources')
  expect(await staticPage.locator('.results > li').count()).toBe(pageSize)
  expect(await staticPage.getByLabel('Next page').getAttribute('href')).toBe('/resources/page/2')
  await staticPage.goto('/resources/courses/video-courses')
  expect(await staticPage.locator('.results > li').count()).toBe(pageSize)
  expect(await staticPage.locator('.results .card').count()).toBeGreaterThan(pageSize)
  await staticPage.close()

  // The sticky header opens the agent guide directly, even when the archive is scrolled.
  const agentPage = await browser.newPage({ baseURL, reducedMotion: 'reduce' })
  for (const width of [1400, 390]) {
    await agentPage.setViewportSize({ width, height: 800 })
    await agentPage.goto('/resources')
    const agents = agentPage.locator('.header-search').getByRole('link', { name: 'Agents' })
    await agentPage.evaluate(() => scrollTo(0, 700))
    await agentPage.waitForFunction(() => scrollY > 300)
    const box = await agents.boundingBox()
    if (!box) throw Error('Expected the Agents link in the header')
    await agentPage.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await agentPage.waitForURL('**/agents', { timeout: 8000 })
    await agentPage.locator('#tools').waitFor()
    expect(await agentPage.getByRole('dialog').count()).toBe(0)
  }
  await agentPage.close()

  const filterPage = await browser.newPage({ baseURL, viewport: { width: 1400, height: 800 } })
  for (const pathname of [
    '/resources',
    '/resources/interactive',
    '/resources/interactive/coding-exercises'
  ]) {
    await filterPage.goto(pathname)
    const pricing = filterPage.getByRole('group', { name: 'Pricing' })
    for (const price of ['free', 'freemium', 'paid']) {
      const name = new RegExp('^' + price + '$', 'i')
      const link = pricing.getByRole('link', { name })
      if (await link.count()) {
        await link.click()
        await filterPage.waitForURL('**/' + price)
      } else {
        await pricing.getByRole('button', { name }).click()
        await filterPage.waitForURL((url) => url.searchParams.get('price') === price)
      }
      await filterPage.getByText('Sponsored preview', { exact: true }).waitFor()
      const picks = filterPage.getByRole('region', { name: 'Popular resources' })
      await picks.waitFor()
      expect(await picks.locator('.pick-meta .badge').allTextContents()).not.toHaveLength(0)
      expect(
        await picks
          .locator('.pick-meta .badge')
          .evaluateAll(
            (badges, price) => badges.every((badge) => badge.classList.contains(price)),
            price
          )
      ).toBe(true)
    }
  }
  await filterPage.close()

  await page.goto('/resources?q=github')
  const stacks = page.getByRole('switch', { name: 'Stack by source' })
  expect(await stacks.getAttribute('aria-checked')).toBe('true')
  const stack = page.locator('.source-stack').first()
  const summary = stack.locator('summary')
  await summary.press('Enter')
  expect(await stack.locator('.card').first().isVisible()).toBe(true)
  expect(await summary.isVisible()).toBe(false)
  expect(
    await stack
      .locator('.stack-members a')
      .first()
      .evaluate((link) => link === document.activeElement)
  ).toBe(true)
  await stacks.click()
  await page.goto('/resources')
  await page
    .locator('.scroll-mode[aria-checked="false"]')
    .filter({ hasText: 'Stack by source' })
    .waitFor()
  expect(await mode.getAttribute('aria-checked')).toBe('false')
  const initial = await cards
    .locator('h2 a')
    .evaluateAll((nodes) => nodes.map((a) => (a as HTMLAnchorElement).href))
  expect(initial.length).toBe(24)
  await cards.first().locator('.bookmark').click()
  await mode.focus()
  await page.keyboard.press('Space')
  await first.waitFor()
  expect(await page.locator('.pagination').count()).toBe(0)
  expect(await first.locator('.bookmark').getAttribute('aria-pressed')).toBe('true')
  // End must skip the middle of the catalog even while the switch retains focus.
  expect(await mode.evaluate((el) => el === document.activeElement)).toBeTruthy()
  await jumpToEnd(Number(await first.getAttribute('aria-setsize')))
  await page.getByRole('button', { name: 'Back to filters' }).click()
  await first.waitFor()
  await page.reload()
  await first.waitFor()
  expect(await mode.getAttribute('aria-checked')).toBe('true')
  const total = Number(await first.getAttribute('aria-setsize'))
  expect(total > 1000).toBeTruthy()
  await checkWindow()
  await page.locator('a[href="#archive-footer"]').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.activeElement === document.querySelector('footer'))
  await page.getByRole('button', { name: 'Back to filters' }).click()
  await first.waitFor()
  await first.locator('h2 a').focus()
  for (let i = 0; i < 24; i++) {
    expect(
      await page.evaluate(() => (document.activeElement as HTMLAnchorElement | null)?.href)
    ).toBe(initial[i])
    const controls = page.locator(
      '.card[aria-posinset="' + (i + 1) + '"] :is(a[href],button:enabled)'
    )
    const count = await controls.count()
    expect(count).toBeGreaterThanOrEqual(3)
    for (let j = 0; j < count; j++) await page.keyboard.press('Tab')
  }
  await page.waitForFunction(() => document.activeElement?.closest('.card')?.ariaPosInSet === '25')
  await deepScroll(20000)
  expect(await page.evaluate(() => document.activeElement?.closest('.card')?.ariaPosInSet)).toBe(
    '25'
  )
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.waitForFunction(() => !document.querySelector('.card[aria-posinset="25"]'))
  const anchor = (await positions())[0]
  const destination = page.locator('.card[aria-posinset="' + (anchor + 3) + '"] h2 a')
  const href = await destination.getAttribute('href')
  await destination.click()
  await page.waitForURL((url) => url.pathname === href)
  await page.goBack()
  await page.waitForFunction((index) => {
    const card = document.querySelector('.card[aria-posinset="' + index + '"]')
    return (
      card &&
      card.getBoundingClientRect().top < innerHeight &&
      card.getBoundingClientRect().bottom > 75
    )
  }, anchor)
  await checkWindow()
  await page.setViewportSize({ width: 390, height: 760 })
  await page.waitForFunction((index) => {
    const card = document.querySelector('.card[aria-posinset="' + index + '"]')
    return (
      card &&
      card.parentElement?.children.length === 1 &&
      card.getBoundingClientRect().top < innerHeight &&
      card.getBoundingClientRect().bottom > 114
    )
  }, anchor)
  await checkWindow()
  // Let native scroll restoration and responsive row measurements settle.
  await page.evaluate(async () => {
    let stable = 0
    while (stable < 4) {
      const y = scrollY
      await new Promise(requestAnimationFrame)
      stable = scrollY === y ? stable + 1 : 0
    }
  })
  await jumpToEnd(total)
  await page.getByRole('button', { name: 'Back to filters' }).click()
  await first.waitFor()
  expect(await mode.evaluate((el) => el === document.activeElement)).toBeTruthy()
  for (const width of [320, 375, 701, 768, 951, 1051, 1200, 1366]) {
    await page.setViewportSize({ width, height: 780 })
    await checkWindow()
  }
  await page.getByLabel('List view').click()
  await page.locator('.virtual-results.list').waitFor()
  await deepScroll(30000)
  await page.keyboard.press('Control+k')
  await page.getByRole('dialog', { name: 'Search & commands' }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: 'Search & commands' }).waitFor({ state: 'hidden' })
  await search.focus()
  await search.fill('python')
  await first.waitFor()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await deepScroll(16000)
  await page.keyboard.press('Control+k')
  await page.getByRole('dialog', { name: 'Search & commands' }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: 'Search & commands' }).waitFor({ state: 'hidden' })
  await search.focus()
  await search.press('Enter')
  await page.waitForFunction(() => document.activeElement?.closest('.card')?.ariaPosInSet === '1')
  await page
    .locator('.filters button')
    .filter({ hasText: /^Free$/ })
    .click()
  await first.waitFor()
  expect(
    await cards.evaluateAll((nodes) => nodes.every((node) => node.querySelector('.free')))
  ).toBeTruthy()
  await page.locator('.sort').click()
  await page.getByRole('option', { name: 'Name A–Z' }).click()
  await first.waitFor()
  const names = await cards.locator('h2').allTextContents()
  expect(names).toStrictEqual([...names].sort((a, b) => a.localeCompare(b, 'en')))
  await search.fill('xyzzy-no-such-result-123456')
  await page.getByText('No matching resources').waitFor()
  expect(await cards.count()).toBe(0)
  await page.goto('/saved')
  await page.locator('.results .bookmark[aria-pressed=true]').waitFor()
  expect(await cards.count()).toBe(1)
  await cards.first().locator('.bookmark').click()
  await page.getByText('No saved resources yet').waitFor()
  await page.goto('/resources/interactive')
  await first.waitFor()
  expect(await page.locator('.virtual-results.list').count()).toBe(1)
  await page.goto('/resources/page/2')
  await page.locator('.card[aria-posinset="25"]').waitFor()
  const pageTwo = await cards.first().locator('h2 a').getAttribute('href')
  await mode.click()
  await page.locator('.pagination').waitFor()
  expect(await cards.first().locator('h2 a').getAttribute('href')).toBe(pageTwo)
  await page.reload()
  await page.locator('.results.list[aria-busy=false]').waitFor()
  expect(await mode.getAttribute('aria-checked')).toBe('false')
  expect(await cards.count()).toBe(24)
  // The reader shares source grouping, but maintains its own scrolling mode.
  await page.goto('/rss')
  await page.locator('.rss-more').waitFor()
  await openDisplay(page)
  expect(await mode.getAttribute('aria-checked')).toBe('false')
  if ((await stacks.getAttribute('aria-checked')) === 'true') await stacks.click()
  await mode.press('Space')
  await closeDisplay(page)
  const pause = page.getByRole('button', { name: 'Pause scrolling' })
  await pause.click()
  const more = page.locator('.rss-more')
  await more.scrollIntoViewIfNeeded()
  const back = page.getByRole('button', { name: 'Back to filters' })
  await back.waitFor()
  expect(await page.locator('.rss .card[data-post-url]').count()).toBe(23)
  await more.click()
  await page.locator('.rss .card[data-post-url]').nth(46).waitFor()
  await back.click()
  await page.locator('#rss-filters:focus').waitFor()
  await page.getByRole('button', { name: 'Resume scrolling' }).click()
  await pause.waitFor()
  await displayClick(page, 'Infinite scroll')
  expect(errors).toStrictEqual([])
  console.log('Scrolling checks passed for ' + total + ' resources.')
} finally {
  await browser.close()
}
