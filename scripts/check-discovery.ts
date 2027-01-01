import { chromium } from 'playwright'
import { expect } from 'bun:test'
import { initial, key } from '../web/app/profile/local'
import { localTestOrigin } from './webmcp-browser'
import type { Post } from '../shared/rss/posts'
import { displayClick } from './rss-controls'

const baseURL = localTestOrigin(3000)
const browser = await chromium.launch()
const errors: string[] = []
const privateWord = 'privateLibraryMarker42'
const traffic: string[] = []
const shots = Bun.env.DISCOVERY_SHOTS
const context = await browser.newContext({
  baseURL,
  viewport: { width: 1360, height: 920 },
  reducedMotion: 'reduce',
  userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36'
})
context.setDefaultTimeout(9500)
context.on('page', (page) => {
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /hydrat|react error|server rendered/i.test(msg.text()))
      errors.push(msg.text())
  })
})
context.on('request', (req) => traffic.push(req.url() + ' ' + (req.postData() ?? '')))
await context.route('**/*', (r) =>
  new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()
)
const page = await context.newPage()
function button(name: string, tab = page) {
  return tab.getByRole('button', { name, exact: true }).first()
}
const panel = page.getByRole('dialog', { name: 'Search & commands' })
const input = panel.getByRole('searchbox')
const queueRows = page.locator('[data-queued-url]')
const scope = (s: string) => panel.getByRole('button', { name: s, exact: true })
const openEvents = () => traffic.filter((t) => t.includes('/api/rss/events?'))
const publicQueries = () => traffic.filter((t) => t.includes('/discovery/search.json?'))
async function capture(name: string) {
  await page.evaluate(() => document.fonts.ready)
  if (shots) await page.screenshot({ path: shots + '/' + name + '.png' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
async function launch(tab = page) {
  await tab.keyboard.press('Control+k')
  const search = tab.getByRole('dialog', { name: 'Search & commands' }).getByRole('searchbox')
  await search.waitFor()
  await tab.waitForFunction(
    () => document.activeElement?.getAttribute('aria-label') === 'Search or enter a command'
  )
}
async function run(text: string) {
  await input.fill(text)
  await input.press('Enter')
}
async function dismiss() {
  await page.keyboard.press('Escape')
  await page.locator('[role=dialog]').waitFor({ state: 'hidden' })
}
async function size(n: number, tab = page) {
  await tab.waitForFunction(
    ({ key, n }) => JSON.parse(localStorage.getItem(key) ?? '{}').queue?.length === n,
    { key, n }
  )
}
async function countQueue(tab = page) {
  return tab.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key) ?? '{}').queue?.map((r: { url: string }) => r.url),
    key
  )
}
try {
  const api = context.request
  const res = await api.get('/start')
  expect(res.ok()).toBe(true)
  const html = await res.text()
  expect(html).toContain('noindex')
  expect(html).not.toContain(privateWord)
  expect(html).not.toContain('Offline test article 0')
  const first = await api.get('/discovery/brief.json')
  const brief = await first.json()
  expect(first.status()).toBe(200)
  expect(brief.posts.length).toBeLessThanOrEqual(48)
  expect(brief.resources.length).toBeLessThanOrEqual(48)
  expect(brief.suggestions).toHaveLength(3)
  expect(JSON.stringify(brief)).not.toContain('summary":')
  expect(
    (
      await api.get('/discovery/brief.json', { headers: { 'If-None-Match': first.headers().etag } })
    ).status()
  ).toBe(304)
  for (const path of [
    'scope=resources&q=after:2026-01-01',
    'scope=articles&q=before:bad',
    'scope=articles&q=is:following',
    'scope=articles&q=is:saved',
    'scope=resources&size=200',
    'scope=articles&cursor=-5',
    'scope=anything',
    'scope=articles&cursor=2'
  ]) {
    expect((await api.get('/discovery/search.json?' + path)).status()).toBe(400)
  }
  for (const length of [200, 201]) {
    const query = encodeURIComponent('  ' + '𐐀'.repeat(length) + '  ')
    expect((await api.get('/discovery/search.json?scope=articles&q=' + query)).status()).toBe(
      length === 200 ? 200 : 400
    )
  }
  for (const scope of ['articles', 'resources']) {
    const path = '/discovery/search.json?scope=' + scope + '&q=python'
    const a = await (await api.get(path)).json()
    expect(a.rows).toHaveLength(5)
    const b = await (await api.get(path + '&cursor=' + a.next + '&version=' + a.version)).json()
    expect(new Set([...a.rows, ...b.rows].map((p) => p.url)).size).toBe(10)
    expect((await api.get(path + '&cursor=' + a.next + '&version=obsolete')).status()).toBe(409)
  }
  const posts: Post[] = await (await api.get('/rss/posts.json')).json()
  expect(posts.length).toBeGreaterThan(50)
  const firstPost = posts[0]
  const savedOld = {
    ...posts[2],
    title: 'Expired unique bookmark',
    articleId: undefined,
    expiresAt: 1
  }
  const publisher = firstPost.source.url
  const calendarPath = '/discovery/calendar.json?publisher=' + encodeURIComponent(publisher)
  const range = await api.get(calendarPath)
  const ranges = await range.json()
  expect(ranges.days).toHaveLength(30)
  expect(ranges.coverage.join(' ')).toContain('Today is partial')
  expect(
    (await api.get(calendarPath, { headers: { 'If-None-Match': range.headers().etag } })).status()
  ).toBe(304)
  const changed = await (
    await api.get(calendarPath + '&version=old&day=' + ranges.days.at(-1).day)
  ).json()
  expect(changed.changed).toBe(true)
  expect(changed.rows).toHaveLength(changed.days.at(-1).count)
  expect((await api.get(calendarPath + '&day=2026-02-30')).status()).toBe(400)
  const since = Date.now() - 45 * 86400000
  await page.goto('/start')
  await button('Hide personal items').waitFor()
  await page.getByText(firstPost.title, { exact: true }).waitFor()
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('INPUT')
  expect(traffic.filter((t) => t.includes('/discovery/brief.json')).length).toBe(1)
  expect(
    traffic.some((t) => t.includes('/rss/posts.json') || t.includes('/profile/index.json'))
  ).toBe(false)
  await capture('start-fresh')
  await page.evaluate(
    ({ key, state, old, first, since }) => {
      localStorage.setItem(key, JSON.stringify(state))
      localStorage.setItem(
        'cs-resources-rss',
        JSON.stringify({ version: 0, state: { saved: [first, old], read: [] } })
      )
      localStorage.setItem('csbuddy-visit', JSON.stringify({ start: since, last: since }))
    },
    {
      key,
      state: {
        ...initial,
        notes: { [firstPost.url]: { name: firstPost.title, body: privateWord, at: since } },
        follows: [publisher]
      },
      first: firstPost,
      old: savedOld,
      since
    }
  )
  await page.reload()
  await page.getByText(/Published since/).waitFor()
  const marker = await page.evaluate(() => JSON.parse(localStorage.getItem('csbuddy-visit')!))
  expect(marker.previous).toBe(since)
  await page.reload()
  await page.getByText(/Published since/).waitFor()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('csbuddy-visit')!).start)).toBe(
    marker.start
  )
  await page.getByRole('button', { name: /Unread articles/ }).click()
  const activity = page.getByRole('region', { name: 'Reading activity' })
  expect(await activity.locator('li').count()).toBe(24)
  await button('Show more items').click()
  expect(await activity.locator('li').count()).toBe(48)
  for (let i = 0; i < 2; i++) {
    const response = page.waitForResponse((r) => r.url().includes('part=posts'))
    await button('Load more posts').click()
    await response
  }
  await page.getByRole('button', { name: /100\s*Unread articles/i }).waitFor()
  await page.getByRole('button', { name: /Saved items/ }).click()
  expect(await activity.locator('li').count()).toBe(2)
  await page.getByRole('button', { name: /New resources/ }).click()
  const recent = brief.resources.filter(
    ({ addedAt }: { addedAt: string }) =>
      Date.parse(addedAt) > since && Date.parse(addedAt) <= marker.start
  )
  expect(await activity.locator('li').count()).toBe(Math.min(24, recent.length))
  await button('Close list').click()
  expect(openEvents()).toHaveLength(0)
  await capture('start-returning')
  console.log(
    'Verified public bootstrap, versioned search, first visit, stable cutoff and partial counters.'
  )

  const trigger = button('Search resources, articles and your library')
  await trigger.focus()
  for (const flags of [{ isComposing: true }, { repeat: true }]) {
    await trigger.dispatchEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, ...flags })
    await trigger.dispatchEvent('keydown', { key: 'j', code: 'KeyJ', altKey: true, ...flags })
  }
  expect(await page.getByRole('dialog').count()).toBe(0)
  await launch()
  await scope('Library').click()
  const before = publicQueries().length
  await run(privateWord)
  await panel.getByText(privateWord, { exact: true }).waitFor()
  expect(page.url()).toBe(baseURL + '/start')
  await run('is:saved "Expired unique"')
  await panel.getByText('Expired unique bookmark', { exact: true }).waitFor()
  expect(await panel.getByRole('link', { name: /Expired unique/ }).getAttribute('href')).toBe(
    savedOld.url
  )
  expect(publicQueries().length).toBe(before)
  await scope('All').click()
  expect(await input.inputValue()).toBe('')
  const suggestions = panel.getByRole('region', { name: 'Tools' })
  await input.fill('json')
  await suggestions.getByText('JSON formatter', { exact: true }).waitFor()
  expect(await suggestions.getByRole('link').count()).toBe(3)
  await suggestions.getByRole('button', { name: /Show all/ }).click()
  expect(await scope('Tools').getAttribute('aria-pressed')).toBe('true')
  expect(await input.inputValue()).toBe('json')
  await scope('More tools').click()
  expect(await suggestions.getByRole('link').count()).toBe(16)
  await input.fill('epoch')
  await input.press('ArrowDown')
  expect(await suggestions.locator('a:focus').getAttribute('href')).toBe('/tools/timestamp')
  await input.fill('no-matching-tool-at-all')
  await panel.getByText(/No matching tools/).waitFor()
  expect(publicQueries().length).toBe(before)
  await scope('All').click()
  await run('after:2026-02-31')
  await panel.getByRole('alert').waitFor()
  expect(publicQueries().length).toBe(before)
  const requestsBeforePhrase = publicQueries().length
  await run('"Offline test article 0"')
  await panel.getByText(/Article · .* · Saved/).waitFor()
  expect(await panel.getByText(firstPost.title, { exact: true }).count()).toBe(2)
  expect(await panel.getByText(privateWord, { exact: true }).count()).toBe(1)
  expect(publicQueries().length - requestsBeforePhrase).toBe(2)
  await run('tech:python is:following is:unread')
  await panel.getByText(firstPost.title, { exact: true }).first().waitFor()
  expect(publicQueries().every((url) => !decodeURIComponent(url).includes('is:following'))).toBe(
    true
  )
  expect(traffic.every((req) => !req.includes(privateWord) && !req.includes(String(since)))).toBe(
    true
  )
  await run('python')
  await panel.getByText('Resources · 0', { exact: true }).waitFor({ state: 'hidden' })
  await button('More resources').waitFor()
  await button('More articles').waitFor()
  await capture('search-results')
  await button('More resources').click()
  const resources = panel
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /^Resources ·/ }) })
  await resources.locator('li').nth(9).waitFor()
  const mock = (url: URL) =>
    url.pathname === '/discovery/search.json' &&
    url.searchParams.get('scope') === 'articles' &&
    url.searchParams.has('cursor')
  await page.route(mock, (r) => r.fulfill({ status: 409 }), { times: 1 })
  await button('More articles').click()
  await panel.getByText(/index changed/).waitFor()
  expect(await resources.locator('li').count()).toBe(10)
  await button('More articles').click()
  await panel
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /^Articles ·/ }) })
    .locator('li')
    .nth(9)
    .waitFor()
  const fail = (url: URL) =>
    url.pathname === '/discovery/search.json' && url.searchParams.get('scope') === 'articles'
  await page.route(fail, (r) => r.fulfill({ status: 503 }), { times: 1 })
  await run('javascript')
  await button('Retry Articles').waitFor()
  await button('More resources').waitFor()
  await button('Retry Articles').click()
  await button('More articles').waitFor()
  // A late reply from a previous query cannot replace a more recent result.
  let release!: () => void
  const delayed = new Promise<void>((resolve) => {
    release = resolve
  })
  const slow = (url: URL) => fail(url) && url.searchParams.get('q') === 'oldsearch'
  await page.route(
    slow,
    async (r) => {
      await delayed
      await r
        .fulfill({
          json: {
            rows: [{ ...firstPost, title: 'Stale provider reply' }],
            total: 1,
            version: 'late',
            next: null
          }
        })
        .catch(() => {})
    },
    { times: 1 }
  )
  const waiting = page.waitForRequest((r) => slow(new URL(r.url())))
  await run('oldsearch')
  await waiting
  await run('python')
  await button('More articles').waitFor()
  release()
  await page.unrouteAll({ behavior: 'wait' })
  expect(await panel.getByText('Stale provider reply').count()).toBe(0)
  await panel.getByText(firstPost.title, { exact: true }).first().waitFor()
  await input.fill('>reading queue')
  await input.press('ArrowDown')
  expect(await page.evaluate(() => document.activeElement?.textContent)).toContain(
    'Open reading queue'
  )
  expect(page.url()).toBe(baseURL + '/start')
  await dismiss()
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute('aria-label') ===
      'Search resources, articles and your library'
  )
  console.log(
    'Verified private search, provider isolation, pagination, rollover and focus restoration.'
  )

  const sourceUrl = '/rss?source=' + encodeURIComponent(publisher)
  await page.goto(sourceUrl)
  const card = page.locator('[data-post-url]').first()
  await card.waitFor()
  await card.locator('h2 a').focus()
  await launch()
  expect(await scope('Articles').getAttribute('aria-pressed')).toBe('true')
  await input.fill('>queue this')
  await panel.getByText('Queue this article').waitFor()
  await input.press('Enter')
  await button('Queue last').click()
  await size(1)
  expect(await countQueue()).toEqual([firstPost.url])
  await card.locator('[data-queue]').click()
  await button('Queue next').click()
  await size(1)
  const secondCard = page.locator('[data-post-url]').nth(1)
  await secondCard.locator('[data-queue]').click()
  await button('Queue last').click()
  await size(2)
  expect(await countQueue()).toEqual([firstPost.url, posts[1].url])
  const queuedJSON = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).queue, key)
  expect(JSON.stringify(queuedJSON)).not.toContain('summary')
  expect(await card.locator('.bookmark').getAttribute('aria-pressed')).toBe('true')
  await card.locator('.bookmark').click()
  await size(2)
  const searchField = page.getByRole('searchbox', { name: 'Search articles' })
  await searchField.focus()
  await page.keyboard.press('Alt+j')
  expect(await page.locator('[role=dialog]').count()).toBe(0)
  await card.locator('h2 a').focus()
  await page.keyboard.press('Alt+j')
  const random = page.getByRole('dialog', { name: 'Discover an article' })
  await random.getByText('Another', { exact: true }).waitFor()
  const one = await random.getByRole('link', { name: /Open article/ }).getAttribute('href')
  expect(posts.filter((p) => p.source.url === publisher).map((p) => p.url)).toContain(one!)
  expect(await countQueue()).not.toContain(one!)
  await random.getByText('Another', { exact: true }).click()
  await page.waitForFunction(
    (url) =>
      document.querySelector<HTMLAnchorElement>('[role=dialog] a[target]')?.href !== url &&
      !!document.querySelector('[role=dialog] a[target]'),
    one
  )
  await page.keyboard.press('Alt+j')
  expect(await page.getByRole('dialog').count()).toBe(1)
  await capture('random')
  await dismiss()
  expect(openEvents()).toHaveLength(0)
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.read)
  ).toEqual([])
  const calendar = page.locator('details.publisher-calendar')
  await calendar.locator('summary').click()
  await calendar.locator('[data-day]').first().waitFor()
  expect(await calendar.locator('[data-day]').count()).toBe(30)
  const day = calendar.locator('[data-filled=true]').last()
  const calendarTree = await calendar.ariaSnapshot()
  expect(calendarTree).toContain('No retained posts')
  expect(calendarTree).toContain('partial day')
  expect(calendarTree).toContain('Select a UTC day')
  const count = Number(await day.locator('b').textContent())
  await day.focus()
  await day.press('Enter')
  await calendar.getByText('Back to calendar').waitFor()
  expect(await calendar.locator('li').count()).toBe(count)
  await calendar.scrollIntoViewIfNeeded()
  await capture('calendar')
  await calendar.getByText('Back to calendar').click()
  expect(await day.evaluate((el) => document.activeElement === el)).toBe(true)
  const empty = calendar.locator('[data-filled=false]').first()
  await calendar.getByRole('combobox').selectOption((await empty.getAttribute('data-day')) ?? '')
  await calendar.getByRole('heading', { name: /No retained posts/ }).waitFor()
  expect(await calendar.locator('li').count()).toBe(0)
  expect(openEvents()).toHaveLength(0)
  const resourcePath = '/resource/' + new URL(publisher).hostname
  const articleDetails = await api.get(resourcePath)
  if (articleDetails.ok()) {
    await page.goto(resourcePath)
    await calendar.locator('summary').click()
    await calendar.locator('[data-day]').first().waitFor()
    expect(await calendar.locator('[data-day]').count()).toBe(30)
  }
  console.log(
    'Verified queue commands, touch controls, random exclusions, preview isolation and the keyboard calendar.'
  )

  await page.goto('/profile#queue')
  await queueRows.nth(1).waitFor()
  await queueRows
    .nth(1)
    .getByRole('button', { name: /Move up/ })
    .click()
  await page.waitForFunction(
    (url) => document.querySelector('[data-queued-url]')?.getAttribute('data-queued-url') === url,
    posts[1].url
  )
  await page.reload()
  await queueRows.nth(1).waitFor()
  expect(await queueRows.first().getAttribute('data-queued-url')).toBe(posts[1].url)
  const other = await context.newPage()
  await other.goto('/start')
  await button('Hide personal items', other).waitFor()
  await other.getByText(posts[1].title, { exact: true }).waitFor()
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem('csbuddy-visit')!).start)).toBe(
    marker.start
  )
  await button('Hide personal items', other).click()
  await button('Show personal items', other).waitFor()
  expect(await other.getByRole('region', { name: 'Reading activity' }).count()).toBe(0)
  expect(await other.getByText('Queued', { exact: false }).count()).toBe(0)
  await other.reload()
  await button('Show personal items', other).waitFor()
  await button('Show personal items', other).click()
  await button('Hide personal items', other).waitFor()
  await capture('queue')
  await context.route('https://example.org/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'Local test publisher' })
  )
  const opened = page.waitForEvent('popup')
  await page.getByRole('link', { name: 'Open next article' }).click()
  const popup = await opened
  await popup.close()
  await page.waitForFunction(
    (url) => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.read.includes(url),
    posts[1].url
  )
  await size(2)
  expect(openEvents().some((t) => t.includes('via=reader'))).toBe(true)
  await queueRows.first().getByRole('button', { name: 'Done', exact: true }).click()
  await size(1)
  await size(1, other)
  await button('Undo').click()
  await size(2)
  expect(await countQueue()).toEqual([posts[1].url, firstPost.url])
  await queueRows
    .last()
    .getByRole('button', { name: /Remove from queue/ })
    .click()
  await size(1)
  await button('Undo').click()
  await size(2)
  await other.close()
  await page.evaluate((k) => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === k) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      original.call(this, name, value)
    }
  }, key)
  await queueRows.first().getByRole('button', { name: 'Done', exact: true }).click()
  await page
    .getByText(/Could not save profile/)
    .first()
    .waitFor()
  await size(2)
  await page.reload()
  await queueRows.nth(1).waitFor()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await page.goto('/profile')
  await page.getByRole('combobox', { name: 'Filter saved library' }).selectOption('Reading queue')
  expect(await page.locator('#items article').count()).toBe(2)
  expect(await page.locator('#items article a').first().getAttribute('href')).toBe(posts[1].url)
  await context.setOffline(false)
  console.log(
    'Verified ordered restore, independent marks, Undo, browser tabs, quota rollback and offline reading queue.'
  )

  const interceptKeys = (u: URL) =>
    u.pathname === '/rss/search.json' &&
    u.searchParams.get('stories') === '1' &&
    u.searchParams.get('mode') === 'keys'
  await page.route(interceptKeys, async (r) => {
    const res = await r.fetch()
    const keys = await res.json()
    // Exercise cross-page reader presentation with a synthetic pair over real server keys.
    for (const key of keys)
      if ([firstPost.url, posts[25].url].includes(key[1])) {
        key[3] = 101
        key[4] = 'original'
      }
    await r.fulfill({ response: res, json: keys })
  })
  await page.goto('/rss')
  await displayClick(page, 'Group duplicate stories')
  await page.getByText(/99 stories · 100 posts/).waitFor()
  const copies = page
    .locator('details')
    .filter({ has: page.locator('[data-copy-url]') })
    .first()
  await copies.locator('summary').click()
  await copies.getByText(/Same original link/).waitFor()
  expect(await copies.locator('[data-copy-url]').getAttribute('data-copy-url')).toBe(posts[25].url)
  await copies.locator('button.bookmark').click()
  await page.waitForFunction(
    (url) =>
      JSON.parse(localStorage.getItem('cs-resources-rss')!).state.saved.some(
        (row: { url: string }) => row.url === url
      ),
    posts[25].url
  )
  expect(await card.locator('.details .bookmark').first().getAttribute('aria-pressed')).toBe(
    'false'
  )
  await capture('story')
  await page.evaluate(
    ({ key, url }) => {
      const state = JSON.parse(localStorage.getItem(key)!)
      state.hidden = [url]
      localStorage.setItem(key, JSON.stringify(state))
    },
    { key, url: firstPost.url }
  )
  await page.reload()
  await page.getByText(/99 stories · 99 posts/).waitFor()
  expect(await page.locator('[data-copy-url]').count()).toBe(0)
  expect(await page.locator('[data-post-url="' + firstPost.url + '"]').count()).toBe(0)
  await displayClick(page, 'Stack by source')
  await page.getByText('100 posts', { exact: true }).first().waitFor()
  expect(await page.evaluate(() => localStorage.getItem('csbuddy-stories'))).toBe('0')
  await page.unroute(interceptKeys)
  console.log('Verified group pagination, copy actions, filtering and source stacking.')

  await page.setViewportSize({ width: 360, height: 820 })
  await page.goto('/start')
  await button('Hide personal items').waitFor()
  await page.getByText(posts[1].title, { exact: true }).waitFor()
  await capture('start-mobile')
  await button('Search resources, articles and your library').click()
  await panel.waitFor()
  await capture('panel-mobile')
  // The software keyboard can leave the layout viewport at 820px while the
  // visible area shrinks and pans. Resizing the browser alone misses this.
  await input.focus()
  await page.evaluate(() => {
    const viewport = window.visualViewport!
    Object.defineProperties(viewport, {
      height: { configurable: true, value: 300 },
      offsetTop: { configurable: true, value: 72 }
    })
    viewport.dispatchEvent(new Event('resize'))
    viewport.dispatchEvent(new Event('scroll'))
  })
  await page.waitForFunction(() => {
    const rect = document.querySelector('[role=dialog]')!.getBoundingClientRect()
    return rect.top >= 72 && rect.bottom <= 372
  })
  const field = await input.boundingBox()
  const syntax = panel.getByText('Search syntax and limits', { exact: true })
  await syntax.scrollIntoViewIfNeeded()
  const end = await syntax.boundingBox()
  expect(end!.y).toBeGreaterThanOrEqual(field!.y + field!.height)
  expect(end!.y + end!.height).toBeLessThanOrEqual(372)
  expect((await input.boundingBox())!.y).toBe(field!.y)
  await page.evaluate(() => {
    const viewport = window.visualViewport!
    Reflect.deleteProperty(viewport, 'height')
    Reflect.deleteProperty(viewport, 'offsetTop')
    viewport.dispatchEvent(new Event('resize'))
  })
  await page.waitForFunction(() => document.querySelector('[role=dialog]')!.clientHeight > 300)
  await scope('Actions').click()
  await panel.getByText('Discover a random article').click()
  await button('Another').waitFor()
  await dismiss()
  await page.goto('/profile#queue')
  await queueRows.first().waitFor()
  await capture('queue-mobile')
  await page.goto('/profile#settings')
  const shortcut = page.getByLabel('Random article shortcut')
  await shortcut.selectOption('off')
  await page.getByRole('heading').first().click()
  await page.keyboard.press('Alt+j')
  expect(await page.getByRole('dialog').count()).toBe(0)
  await shortcut.selectOption('y')
  await page.getByRole('heading').first().click()
  await page.keyboard.press('Alt+y')
  await button('Another').waitFor()
  await dismiss()
  await page.getByLabel('Remember visits on this device').uncheck()
  await page.waitForFunction(() => localStorage.getItem('csbuddy-visit') === 'off')
  await page.route('**/discovery/brief.json', (r) => r.fulfill({ status: 503 }), { times: 1 })
  await page.goto('/start')
  await button('Retry').waitFor()
  await page.getByText(posts[1].title, { exact: true }).waitFor()
  expect(await page.getByText(/Published since/).count()).toBe(0)
  await button('Retry').click()
  await page.getByRole('button', { name: /Unread articles/ }).waitFor()
  const limited = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 820 },
    reducedMotion: 'reduce'
  })
  limited.setDefaultTimeout(9500)
  await limited.route('**/*', (r) =>
    new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()
  )
  await limited.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError')
      }
    })
  })
  await limited.goto('/start')
  await limited.getByText(/Storage is restricted/).waitFor()
  await limited.getByText(firstPost.title, { exact: true }).waitFor()
  await limited.close()
  expect(errors).toEqual([])
  expect(traffic.every((req) => !req.includes(privateWord) && !req.includes(String(since)))).toBe(
    true
  )
  expect(
    traffic.some((req) => /discovery_result_open|queue_done|random_open|start_used/.test(req))
  ).toBe(false)
  console.log(
    'Verified mobile controls, shortcut preferences, storage restrictions and failed requests.'
  )

  // Independent device with UTC time. A clock tick must never advance visit activity.
  const midnight = await browser.newPage({ baseURL, timezoneId: 'UTC', reducedMotion: 'reduce' })
  midnight.setDefaultTimeout(9500)
  await midnight.route('**/*', (r) =>
    new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()
  )
  await midnight.clock.install({ time: new Date('2026-12-29T23:59:30Z') })
  await midnight.goto('/start')
  await midnight.getByText('23:59', { exact: true }).waitFor()
  const timeBefore = await midnight.evaluate(() => localStorage.getItem('csbuddy-visit'))
  await midnight.clock.fastForward(35000)
  await midnight.getByText('00:00', { exact: true }).waitFor()
  expect(await midnight.locator('time').getAttribute('datetime')).toContain('2026-12-30')
  expect(await midnight.evaluate(() => localStorage.getItem('csbuddy-visit'))).toBe(timeBefore)
  await midnight.close()

  // Two tabs make independent edits while the queue lock is held. Neither may overwrite the other.
  const peer = await context.newPage()
  await page.goto(sourceUrl)
  await peer.goto(sourceUrl)
  const additions = [posts[2].url, posts[3].url]
  for (const [i, tab] of [page, peer].entries()) {
    await tab
      .locator('[data-post-url="' + additions[i] + '"] [data-queue]')
      .first()
      .click()
    await button('Queue last', tab).waitFor()
  }
  await page.evaluate(
    () =>
      new Promise<void>((held) => {
        void navigator.locks.request(
          'csbuddy-queue',
          () =>
            new Promise<void>((release) => {
              window.addEventListener('release-queue', () => release(), { once: true })
              held()
            })
        )
      })
  )
  await Promise.all([button('Queue last').click(), button('Queue last', peer).click()])
  await page.waitForFunction(
    async () =>
      (await navigator.locks.query()).pending?.filter((entry) => entry.name === 'csbuddy-queue')
        .length === 2
  )
  await page.evaluate(() => window.dispatchEvent(new Event('release-queue')))
  await size(4, page)
  await size(4, peer)
  expect((await countQueue()).slice(-2).sort()).toEqual(additions.sort())
  await peer.close()

  await page.goto('/profile#settings')
  await page.getByLabel('Share discovery action counts').check()
  const used = page.waitForRequest(
    (req) => req.url().endsWith('/api/metrics') && req.postData()?.includes('start_used') === true
  )
  await page.goto('/start')
  const event = (await used).postDataJSON()
  await button('Hide personal items').waitFor()
  await page.evaluate((post) => {
    const key = 'cs-resources-rss'
    const store = JSON.parse(localStorage.getItem(key)!)
    store.state.saved = [{ ...post, url: post.url + '?utm_source=previous' }]
    localStorage.setItem(key, JSON.stringify(store))
    window.dispatchEvent(new StorageEvent('storage', { key }))
  }, posts[6])
  await launch()
  await scope('Articles').click()
  await run('"' + posts[6].title + '"')
  await panel.getByRole('button', { name: 'Unsave ' + posts[6].title, exact: true }).click()
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('cs-resources-rss')!).state.saved.length === 0
  )
  await dismiss()
  expect(Object.keys(event).sort()).toEqual(['event', 'eventId', 'v'])
  expect(event.event).toBe('start_used')
  expect(
    traffic.every((request) => !request.includes(privateWord) && !request.includes(String(since)))
  ).toBe(true)
  expect(errors).toEqual([])
  console.log(
    'Verified midnight rollover, deferred requests, concurrent queue writes and opt-in action fields.'
  )
} catch (error) {
  console.error('Failed at', page.url(), (await page.locator('body').textContent())?.slice(0, 460))
  if (shots) await page.screenshot({ path: shots + '/failed.png' })
  throw error
} finally {
  await browser.close()
}
