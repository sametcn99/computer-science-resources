import { expect } from 'bun:test'
import { chromium } from 'playwright'
import { parseBackup } from '../web/app/transfer'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce'
  })
  page.setDefaultTimeout(7000)
  const failures: string[] = []
  const requests: URL[] = []
  page.on('pageerror', (error) => failures.push(error.message))
  page.on('request', (request) => requests.push(new URL(request.url())))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const cards = page.locator('main .results[aria-busy=false] .card:visible')
  const first = cards.first()
  const undo = button('Undo')
  async function noOverflow() {
    const width = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(width, page.url()).toBeLessThanOrEqual(0)
  }
  await page.goto('/')
  await first.waitFor()
  await button('Jump to results ↓').click()
  expect(await page.evaluate(() => !!document.activeElement?.closest('.results'))).toBeTrue()
  for (const width of [320, 390, 720, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await noOverflow()
  }
  for (let i = 0; i < 20; i++) {
    const card = cards.nth(i % 5)
    const target = card.locator('h2 a')
    const href = await target.getAttribute('href')
    await target.scrollIntoViewIfNeeded()
    if (i % 2) await target.click()
    else await target.press('Enter')
    await page.locator('.profile h1').waitFor()
    expect(new URL(page.url()).pathname).toBe(href!)
    await page.goBack()
    await page.locator('li[data-returned] h2 a[href="' + href + '"]').waitFor()
    if (!(i % 2))
      await page.waitForFunction(
        (href) => document.activeElement?.getAttribute('href') === href,
        href
      )
  }
  console.log('Verified twenty returns to the exact resource.')
  await page.setViewportSize({ width: 320, height: 780 })
  await first.locator('h2 a').click()
  const actions = page.locator('.detail-actions')
  await actions.waitFor()
  await noOverflow()
  const save = await actions.locator('button[aria-pressed]').boundingBox()
  const share = await actions.locator('.share-resource').boundingBox()
  expect(save?.y).toBe(share?.y)
  await page.goBack()
  await first.waitFor()
  await first.locator('.bookmark').click()
  requests.length = 0
  const toggleSaved = button('Saved')
  const transfer = button('Import & export')
  expect(await page.locator('a[href="/saved"]').count()).toBe(0)
  await toggleSaved.click()
  await page.waitForURL('**/?saved=1')
  expect(await toggleSaved.getAttribute('aria-pressed')).toBe('true')
  await first.waitFor()
  expect(
    requests.some((r) => r.searchParams.get('mode') === 'keys' || r.searchParams.has('pick'))
  ).toBeFalse()
  await first.locator('.bookmark').press('Enter')
  await page.getByText('No saved resources yet').waitFor()
  await page.waitForFunction(() => !!document.activeElement?.closest('.undo-notice, .empty'))
  for (const width of [320, 360, 381, 390, 440, 481, 540, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 780 })
    expect(
      await page.locator('.heading').evaluate((heading) => {
        const count = heading.querySelector('.count')!.firstChild!
        const original = count.textContent
        count.textContent = '10000'
        const fits = heading.clientHeight <= 44 && heading.scrollWidth <= heading.clientWidth
        count.textContent = original
        return fits
      }),
      'Saved heading at ' + width
    ).toBeTrue()
  }
  await page.setViewportSize({ width: 320, height: 780 })
  await transfer.click()
  await page.getByRole('dialog').waitFor()
  expect(await button('Export JSON').count()).toBe(0)
  await noOverflow()
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('[]')
  })
  await page.getByRole('alert').waitFor()
  await page.keyboard.press('Escape')
  await undo.click()
  await first.waitFor()
  await transfer.click()
  const exported = page.waitForEvent('download')
  await button('Export JSON').click()
  const path = await (await exported).path()
  const data = parseBackup(await Bun.file(path).text())
  expect(data.resources).toHaveLength(1)
  expect(() =>
    parseBackup(JSON.stringify({ ...data, resources: ['javascript:void(0)'] }))
  ).toThrow()
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        posts: [],
        resources: [...data.resources, 'https://sqlbolt.com/', 'https://sqlbolt.com/']
      })
    )
  })
  await page.getByText('backup.json', { exact: true }).waitFor()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('cs-resources')!).state.saved.length)
  ).toBe(1)
  await noOverflow()
  await button('Merge').click()
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('cs-resources')!).state.saved.length === 2
  )
  await noOverflow()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('searchbox').fill('SQLBolt')
  await first.getByRole('link', { name: 'SQLbolt', exact: true }).waitFor()
  expect(await cards.count()).toBe(1)
  await button('Free').click()
  expect(new URL(page.url()).searchParams.get('saved')).toBe('1')
  await toggleSaved.click()
  const search = new URL(page.url()).searchParams
  expect(search.has('saved')).toBeFalse()
  expect(search.get('q')).toBe('SQLBolt')
  expect(search.get('price')).toBe('free')
  await page.goBack()
  await page.locator('.saved-filter[aria-pressed=true]').waitFor()
  await page.reload()
  await page.locator('.saved-filter[aria-pressed=true]').waitFor()
  await first.getByRole('link', { name: 'SQLbolt', exact: true }).waitFor()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('aside a[href="/"]').click()
  await page.locator('.saved-filter[aria-pressed=false]').waitFor()
  expect(new URL(page.url()).search).toBe('')
  await page.setViewportSize({ width: 320, height: 780 })
  console.log('Verified mobile detail actions, Saved filtering, history, undo and JSON merge.')
  await page.goto('/?q=beginner+SQL+joins+lab&price=free')
  await page.getByRole('button', { name: /Try “SQL”/ }).click()
  await first.waitFor()
  expect(new URL(page.url()).searchParams.get('price')).toBe('free')
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
  await button('Ask your AI agent').click()
  await page.getByLabel(/Include public scope/).check()
  await button('Copy prompt with URL').first().click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('price free')
  expect(copied).not.toContain('q=')
  await page.keyboard.press('Escape')
  await button('Pin for later').click()
  await page.goBack()
  await page.getByText('No matching resources').waitFor()
  await page.goto('/')
  await first.waitFor()
  await page.keyboard.press('Control+k')
  await page.getByText('Resume SQL', { exact: false }).waitFor()
  await button('Clear pins').click()
  await page.goto('/rss')
  await page.getByRole('switch', { name: 'Stack by source' }).click()
  const posts = page.locator('.rss .card[data-post-url]')
  const post = posts.first()
  await post.locator('.rss-toggle').click()
  await post.locator('[aria-label^="Only "]').click()
  await post.waitFor()
  const before = await page.evaluate(
    () => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.read
  )
  await button('Mark all as read').click()
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.read.length > 1
  )
  await undo.click()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.read)
  ).toEqual(before)
  // Opening an article after the bulk action should preserve that later choice on Undo.
  await button('Mark all as read').click()
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.read.length > 1
  )
  const revisited = posts.nth(1)
  const url = await revisited.getAttribute('data-post-url')
  await revisited.locator('h2 a').evaluate((link) => {
    if (!(link instanceof HTMLAnchorElement)) throw Error('Expected an article link')
    link.addEventListener('click', (event) => event.preventDefault(), { once: true })
    link.click()
  })
  await undo.click()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.read)
  ).toEqual([...before, url])
  await button('Views').click()
  expect(await page.getByLabel('Save current view').inputValue()).not.toBe('')
  await page.keyboard.press('Escape')
  await noOverflow()
  expect(failures).toEqual([])
  console.log('Verified query recovery, pinning, publisher shortcut and scoped RSS undo.')
} finally {
  await browser.close()
}
