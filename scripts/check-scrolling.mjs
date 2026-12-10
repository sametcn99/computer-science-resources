import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const baseURL = process.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1400, height: 800 },
    reducedMotion: 'reduce'
  })
  const errors = []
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
      const header = document.querySelector('header').getBoundingClientRect().bottom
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
      return [...list.children].every((row, i, rows) => {
        if (!i || +row.dataset.index !== +rows[i - 1].dataset.index + 1) return true
        const distance =
          row.getBoundingClientRect().top - rows[i - 1].getBoundingClientRect().bottom
        return Math.abs(distance - gap) < 1
      })
    })
    const indices = await cards.evaluateAll((nodes) =>
      nodes.map((node) => +node.getAttribute('aria-posinset'))
    )
    assert(indices.length > 0 && indices.length < 70, 'DOM size stays bounded')
    assert.equal(new Set(indices).size, indices.length)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  async function deepScroll(y) {
    await page.evaluate((y) => window.scrollTo(0, y), y)
    await page.waitForFunction(
      () => +document.querySelector('.virtual-results ul:last-child')?.dataset.index > 40
    )
    await checkWindow()
    const visible = await positions()
    assert(visible.length > 0 && visible[0] > 24)
    return visible[0]
  }

  const staticPage = await browser.newPage({ baseURL, javaScriptEnabled: false })
  await staticPage.goto('/')
  assert.equal(await staticPage.locator('.results .card').count(), 24)
  assert.equal(await staticPage.getByLabel('Next page').getAttribute('href'), '/resources/page/2')
  await staticPage.close()

  await page.goto('/')
  assert.equal(await mode.getAttribute('aria-checked'), 'false')
  const initial = await cards.locator('h2 a').evaluateAll((nodes) => nodes.map((a) => a.href))
  assert.equal(initial.length, 24)
  await cards.first().locator('.bookmark').click()
  await mode.focus()
  await page.keyboard.press('Space')
  await first.waitFor()
  assert.equal(await page.locator('.pagination').count(), 0)
  assert.equal(await first.locator('.bookmark').getAttribute('aria-pressed'), 'true')
  await page.reload()
  await first.waitFor()
  assert.equal(await mode.getAttribute('aria-checked'), 'true')
  const total = Number(await first.getAttribute('aria-setsize'))
  assert(total > 1000)
  await checkWindow()
  await page.locator('a[href="#archive-footer"]').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.activeElement === document.querySelector('footer'))
  await page.getByRole('button', { name: 'Back to filters' }).click()
  await first.waitFor()
  await first.locator('h2 a').focus()
  for (let i = 0; i < 24; i++) {
    assert.equal(await page.evaluate(() => document.activeElement.href), initial[i])
    for (let j = 0; j < 3; j++) await page.keyboard.press('Tab')
  }
  assert.equal(
    await page.evaluate(() => document.activeElement.closest('.card')?.ariaPosInSet),
    '25'
  )
  await deepScroll(20000)
  assert.equal(
    await page.evaluate(() => document.activeElement.closest('.card')?.ariaPosInSet),
    '25'
  )
  await page.evaluate(() => document.activeElement.blur())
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
      card.parentElement.children.length === 1 &&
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
  await page.keyboard.press('End')
  await page.locator('.card[aria-posinset="' + total + '"]').waitFor()
  await page.waitForFunction(
    () => document.querySelector('footer').getBoundingClientRect().top < innerHeight
  )
  await checkWindow()
  await page.getByRole('button', { name: 'Back to filters' }).click()
  await first.waitFor()
  assert(await mode.evaluate((el) => el === document.activeElement))
  for (const width of [320, 375, 701, 768, 951, 1051, 1200, 1366]) {
    await page.setViewportSize({ width, height: 780 })
    await checkWindow()
  }
  await page.getByLabel('List view').click()
  await page.locator('.virtual-results.list').waitFor()
  await deepScroll(30000)
  await page.keyboard.press('Control+k')
  await search.fill('python')
  await first.waitFor()
  assert.equal(await page.evaluate(() => scrollY), 0)
  await deepScroll(16000)
  await page.keyboard.press('Control+k')
  await search.press('Enter')
  await page.waitForFunction(() => document.activeElement.closest('.card')?.ariaPosInSet === '1')
  await page
    .locator('.filters button')
    .filter({ hasText: /^Free$/ })
    .click()
  await first.waitFor()
  assert(await cards.evaluateAll((nodes) => nodes.every((node) => node.querySelector('.free'))))
  await page.locator('.sort').click()
  await page.getByRole('option', { name: 'Name A–Z' }).click()
  await first.waitFor()
  const names = await cards.locator('h2').allTextContents()
  assert.deepEqual(
    names,
    [...names].sort((a, b) => a.localeCompare(b, 'en'))
  )
  await search.fill('xyzzy-no-such-result-123456')
  await page.getByText('No matching resources').waitFor()
  assert.equal(await cards.count(), 0)
  await page.goto('/saved')
  await page.locator('.results .bookmark[aria-pressed=true]').waitFor()
  assert.equal(await cards.count(), 1)
  await cards.first().locator('.bookmark').click()
  await page.getByText('No saved resources yet').waitFor()
  await page.goto('/resources/interactive')
  await first.waitFor()
  assert.equal(await page.locator('.virtual-results.list').count(), 1)
  await page.goto('/resources/page/2')
  await page.locator('.card[aria-posinset="25"]').waitFor()
  const pageTwo = await cards.first().locator('h2 a').getAttribute('href')
  await mode.click()
  await page.locator('.pagination').waitFor()
  assert.equal(await cards.first().locator('h2 a').getAttribute('href'), pageTwo)
  await page.reload()
  await page.locator('.results.list').waitFor()
  assert.equal(await mode.getAttribute('aria-checked'), 'false')
  assert.equal(await cards.count(), 24)
  assert.deepEqual(errors, [])
  console.log('Scrolling checks passed for ' + total + ' resources.')
} finally {
  await browser.close()
}
