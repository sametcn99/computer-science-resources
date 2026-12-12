import { expect } from 'bun:test'
import { chromium } from 'playwright'
import { rankCatalog } from '../shared/editorial-catalog'
import { sourceRuns } from '../shared/source-runs'
import { resourcePath, type Entry } from '../web/app/shared'
import { publishCatalogOrder } from '../worker/catalog-ranking'
import { saveRanks } from '../worker/metadata/store'
import { openRuntime } from '../worker/runtime'

const url = (Bun.env.SITE_URL ?? 'http://127.0.0.1:3000') + '/collection-search.json?'
if (!Bun.env.CSBUDDY_STORAGE)
  throw Error('Set CSBUDDY_STORAGE to the test server fixture directory')
const db = openRuntime()
const browser = await chromium.launch()
try {
  async function get<T>(query: string): Promise<T> {
    const response = await fetch(url + query)
    expect(response.status).toBe(200)
    return response.json()
  }
  // Exercise cold startup separately from the ranked fixture that creates a visible stack.
  const initial = publishCatalogOrder(db, rankCatalog)
  const keys = (rank: string) => get<[number, string][]>('rank=' + rank + '&mode=keys')
  expect((await keys(initial)).map(([, url]) => url)).toEqual(
    rankCatalog.collections[0].rows.map((r) => r.url)
  )
  saveRanks(db, 'fixture-a', { 'github.com': 1 })
  db.run('REPLACE INTO catalog_authority VALUES(1,?,?,?,?)', [
    rankCatalog.id,
    'fixture-a',
    Date.now(),
    JSON.stringify({ 'github.com': 99 })
  ])
  const first = publishCatalogOrder(db, rankCatalog)
  expect(await get('mode=ranking')).toEqual({ version: first })
  const before = await keys(first)
  const urls = before.map(([, url]) => url)
  expect(new Set(urls).size).toBe(rankCatalog.collections[0].rows.length)
  expect(await get('rank=' + first + '&mode=runs')).toEqual(sourceRuns(urls))
  expect(
    await get<{ rows: Entry[] }>('rank=' + first + '&page=2').then((r) => r.rows.map((r) => r.url))
  ).toEqual(urls.slice(24, 48))
  expect(
    await get<{ rows: Entry[] }>('rank=' + first + '&q=leet%20code').then((r) => r.rows[0].name)
  ).toBe('LeetCode')
  const firstPage = await get<{ rows: Entry[] }>('rank=' + first + '&mode=stacked')
  const latest = await fetch(url + 'rank=latest&mode=stacked')
  expect(latest.headers.get('x-catalog-rank')).toBe(first)
  expect(latest.headers.get('server-timing')).toContain('order;desc="hit"')
  expect(await latest.json()).toEqual(firstPage)
  const secondPage = await get<{ rows: Entry[] }>('rank=' + first + '&mode=stacked&page=2')

  const page = await browser.newPage({
    baseURL: Bun.env.SITE_URL ?? 'http://127.0.0.1:3000',
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce'
  })
  const ranked = page.waitForResponse(
    (response) =>
      response.url().includes('mode=stacked') &&
      (response.url().includes('rank=' + first) ||
        (response.url().includes('rank=latest') && response.headers()['x-catalog-rank'] === first))
  )
  await page.goto('/resources?sort=3')
  await ranked
  const links = page.locator('.results h2 a')
  const displayed = () =>
    links.evaluateAll((nodes) => nodes.map((link) => link.getAttribute('href')))
  await page.waitForFunction(
    (hrefs) =>
      JSON.stringify(
        [...document.querySelectorAll('.results h2 a')].map((a) => a.getAttribute('href'))
      ) === JSON.stringify(hrefs),
    firstPage.rows.map(resourcePath)
  )

  db.run('REPLACE INTO catalog_authority VALUES(1,?,?,?,?)', [
    rankCatalog.id,
    'fixture-b',
    Date.now(),
    JSON.stringify({ 'leetcode.com': 94, 'coursera.org': 11 })
  ])
  const next = publishCatalogOrder(db, rankCatalog)
  expect(next).not.toBe(first)
  expect(await get('mode=ranking')).toEqual({ version: next })
  expect(await keys(next)).not.toEqual(before)
  expect(await keys(first)).toEqual(before)
  expect((await fetch(url + 'rank=' + 'f'.repeat(64))).status).toBe(409)

  await page.getByLabel('Next page').click()
  await page.locator('[aria-current=page][aria-label="Page 2"]').waitFor()
  expect(await displayed()).toEqual(secondPage.rows.map(resourcePath))
  expect(new URL(page.url()).searchParams.get('page')).toBe('2')
  await page.goBack()
  await page.locator('[aria-current=page][aria-label="Page 1"]').waitFor()
  expect(await displayed()).toEqual(firstPage.rows.map(resourcePath))
  const stack = page.locator('.results > .source-stack summary').first()
  await stack.press('Enter')
  await page.locator('.results .source-stack details[open] .card').first().waitFor()
  const runs = page.waitForResponse(
    (r) => r.url().includes('rank=' + first) && r.url().includes('mode=runs')
  )
  await page.getByRole('switch', { name: 'Infinite scroll' }).click()
  await runs
  await page.locator('.virtual-results .card[aria-posinset="1"]').waitFor()
  await page.keyboard.press('End')
  await page.waitForFunction(
    () => document.querySelector('footer')!.getBoundingClientRect().top < innerHeight
  )
  expect(
    await page.locator('.virtual-results .card, .virtual-results .source-stack').count()
  ).toBeLessThan(75)
  const expired = await browser.newPage({ baseURL: Bun.env.SITE_URL ?? 'http://127.0.0.1:3000' })
  let lookups = 0
  await expired.route('**/collection-search.json?mode=ranking', async (route) => {
    lookups++
    if (lookups === 1) await route.fulfill({ json: { version: 'f'.repeat(64) } })
    else await route.continue()
  })
  // Popularity pins the current publication, including after expiry.
  await expired.goto('/resources?sort=3')
  await expired
    .locator('main .results[aria-busy=false] .card')
    .first()
    .waitFor({ state: 'attached' })
  expect(lookups).toBe(2)
  const fresh = await get<{ rows: Entry[] }>('rank=' + next + '&mode=stacked')
  expect(
    await expired
      .locator('.results h2 a')
      .evaluateAll((nodes) => nodes.map((link) => link.getAttribute('href')))
  ).toEqual(fresh.rows.map(resourcePath))
  await expired.close()
  console.log(
    'Verified SQLite ranking publication, pinned versions, flat and stacked pagination, stack expansion and infinite scroll.'
  )
} finally {
  await browser.close()
  db.close()
}
