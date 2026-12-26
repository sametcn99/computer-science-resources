import { expect } from 'bun:test'
import { chromium, type Page } from 'playwright'
import { pageSize } from '../shared/resources'
import { sourceRuns, sourcePage } from '../shared/source-runs'
import { origin, resourcePath, type Entry } from '../web/app/shared'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
const errors: string[] = []
async function page() {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1400, height: 800 },
    reducedMotion: 'reduce'
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(10000)
  return page
}
async function waitForVisibleRows(page: Page, selector: string) {
  await page.waitForFunction((selector) => {
    const top = document.querySelector('header')!.getBoundingClientRect().bottom
    return Array.from(document.querySelectorAll(selector)).some((row) => {
      const rect = row.getBoundingClientRect()
      return rect.bottom > top && rect.top < innerHeight
    })
  }, selector)
}

async function standaloneApiReference() {
  const p = await page()
  await p.goto('/agents')
  await p.getByRole('link', { name: 'Interactive API reference', exact: true }).click()
  await p.waitForURL('**/api-reference')
  await p.getByRole('heading', { name: 'CSBuddy Public API', exact: true }).waitFor()
  expect(await p.locator('iframe, #archive-footer').count()).toBe(0)
  await p
    .getByRole('link', { name: /Browse and search resources/ })
    .first()
    .click()
  await p
    .getByRole('button', { name: /^test request \(get \/api\/v1\/resources\)$/i })
    .first()
    .click()
  const [response] = await Promise.all([
    p.waitForResponse((r) => {
      const url = new URL(r.url())
      return url.pathname === '/api/v1/resources' && url.searchParams.get('query') === 'SQL'
    }),
    p
      .getByRole('button', { name: /^send( |$)/i })
      .first()
      .click()
  ])
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('application/json')
  expect((await response.json()).resources.length).toBeGreaterThan(0)
  await p.close()
}

async function agentHelp() {
  const p = await page()
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await p.goto('/resources')
  const agents = p.locator('.header-search').getByRole('link', { name: 'Agents', exact: true })
  expect(await agents.getAttribute('href')).toBe('/agents')
  await agents.focus()
  await p.keyboard.press('Enter')
  await p.waitForURL('**/agents')
  await p.locator('#archive').getByText('browse_collection', { exact: true }).waitFor()
  expect(await p.getByRole('dialog').count()).toBe(0)
  const plan = p.locator('#prompts article').filter({ hasText: 'Build a practice plan' })
  await plan.getByRole('button', { name: 'Copy prompt', exact: true }).click()
  await p.locator('[data-notice=success]').first().waitFor()
  const archivePrompt = await p.evaluate(() => navigator.clipboard.readText())
  expect(archivePrompt).toContain('get_resource_details')
  expect(archivePrompt).toContain('include="related,preview"')
  expect(archivePrompt).not.toContain('find_related_resources')
  expect(archivePrompt).toContain('three-session practice plan')

  await p.setViewportSize({ width: 320, height: 760 })
  await p.goto('/rss')
  const rss = p.getByRole('button', { name: 'Ask AI about RSS' })
  await rss.click()
  const rssGuide = p.getByRole('dialog', { name: 'Use RSS with an AI agent' })
  await rssGuide.getByText('list_rss_sources', { exact: true }).waitFor()
  await rssGuide.getByText('search_rss_posts', { exact: true }).waitFor()
  await rssGuide.getByRole('button', { name: 'Copy prompt with URL' }).click()
  const rssPrompt = await p.evaluate(() => navigator.clipboard.readText())
  expect(rssPrompt).toMatch(/https?:\/\/[^ ]+\/rss/)
  expect(rssPrompt).toContain('WebMCP')
  expect(rssPrompt).toContain('list_rss_sources')
  expect(rssPrompt).toContain('search_rss_posts')
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await p.keyboard.press('Escape')
  await rssGuide.waitFor({ state: 'hidden' })
  expect(await rss.evaluate((el) => document.activeElement === el)).toBe(true)
  await p.close()
}

async function delayedKeyboardPage() {
  const p = await page()
  await p.addInitScript(() =>
    localStorage.setItem(
      'cs-resources',
      JSON.stringify({ version: 0, state: { stacked: false, infinite: true } })
    )
  )
  const gate = Promise.withResolvers<void>()
  await p.route('**/collection-search.json?**page=2', async (route) => {
    await gate.promise
    await route.continue()
  })
  await p.goto('/resources')
  const card = p.locator('.virtual-results .card[aria-posinset="24"]')
  const list = p.locator('.virtual-results')
  await list.locator('.card').first().waitFor()
  await list.evaluate((el) => scrollTo(0, scrollY + el.getBoundingClientRect().top + 1150))
  await card.locator('.details :is(a,button)').last().focus()
  await p.keyboard.press('Tab')
  expect(
    await card
      .locator('.details :is(a,button)')
      .last()
      .evaluate((el) => el === document.activeElement)
  ).toBe(true)
  gate.resolve()
  await p.waitForFunction(() => document.activeElement?.closest('.card')?.ariaPosInSet === '25')
  await p.close()
}

async function filteredPagination() {
  const p = await page()
  await p.goto('/resources?q=python&sort=1')
  const nav = p.getByRole('navigation', { name: 'Pages' })
  const firstLink = p.locator('.results .card h2 a').first()
  await nav.getByRole('button', { name: 'Page 1', exact: true }).waitFor()
  const first = await firstLink.getAttribute('href')
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await p.route('**/collection-search.json?**page=2', async (route) => {
    await gate
    await route.continue()
  })
  const next = nav.getByRole('button', { name: 'Next page' })
  await next.scrollIntoViewIfNeeded()
  const y = await p.evaluate(() => scrollY)
  await next.click()
  await p.locator('.results[aria-busy=true]').waitFor()
  expect(await firstLink.getAttribute('href')).toBe(first)
  expect(await p.evaluate(() => scrollY)).toBeCloseTo(y, 0)
  release()
  await nav.locator('[aria-current=page][aria-label="Page 2"]').waitFor()
  expect(await firstLink.getAttribute('href')).not.toBe(first)
  expect(await p.evaluate(() => scrollY)).toBe(0)
  await p.goBack()
  await nav.locator('[aria-current=page][aria-label="Page 1"]').waitFor()
  expect(await firstLink.getAttribute('href')).toBe(first)
  await p.goForward()
  await nav.locator('[aria-current=page][aria-label="Page 2"]').waitFor()
  expect(await firstLink.getAttribute('href')).not.toBe(first)
  await p.close()
}

async function numberedPageJump() {
  const p = await page()
  await p.route('**/collection-search.json?mode=ranking', (route) =>
    route.fulfill({ json: { version: null } })
  )
  await p.setViewportSize({ width: 320, height: 780 })
  await p.goto('/resources')
  const nav = p.getByRole('navigation', { name: 'Pages' })
  const field = nav.getByRole('textbox', { name: 'Go to page' })
  await field.fill('0')
  await field.press('Enter')
  await nav.getByRole('alert').waitFor()
  expect(await field.getAttribute('aria-invalid')).toBe('true')
  expect(new URL(p.url()).pathname).toBe('/resources')
  await field.fill('3')
  await field.press('Enter')
  await p.waitForURL('**/resources/page/3')
  await nav.locator('[aria-current=page][aria-label="Page 3"]').waitFor()
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await p.goto('/resources?q=python&sort=1')
  await nav.getByRole('button', { name: 'Page 1', exact: true }).waitFor()
  await field.fill('2')
  await nav.getByRole('button', { name: 'Go', exact: true }).click()
  await nav.locator('[aria-current=page][aria-label="Page 2"]').waitFor()
  const url = new URL(p.url())
  expect(url.searchParams.get('q')).toBe('python')
  expect(url.searchParams.get('sort')).toBe('1')
  expect(url.searchParams.get('page')).toBe('2')
  await p.close()
}

async function archiveWindows() {
  const p = await page()
  const scope = '/resources/interactive/coding-exercises'
  const query = '/collection-search.json?collection=' + encodeURIComponent(scope) + '&sort=1'
  const keys: [number, string][] = await (await p.request.get(query + '&mode=keys')).json()
  const runs: [number, number][] = await (await p.request.get(query + '&mode=runs')).json()
  expect(runs).toEqual(sourceRuns(keys.map(([, url]) => url)))
  const run = runs.find(([, length]) => length > pageSize * 2)!
  expect(run).toBeDefined()
  const startPage = Math.floor(run[0] / pageSize) + 1
  await p.goto(scope + '?sort=1&page=' + startPage)
  await p.locator('.sponsor-card + .spotlight').waitFor()
  const layoutRequest = '**/collection-search.json?**mode=runs'
  await p.route(layoutRequest, (route) => route.fulfill({ status: 503 }))
  await p.getByRole('switch', { name: 'Infinite scroll' }).click()
  const retry = p.getByRole('button', { name: 'Retry' })
  await retry.waitFor()
  await p.unroute(layoutRequest)
  await retry.click()
  const stack = p.locator('.virtual-results .source-stack[data-position="' + (run[0] + 1) + '"]')
  await stack.waitFor()
  const meta = await stack.locator('.stack-meta').textContent()
  expect(meta).toContain(run[1] + ' resources')
  expect(meta).not.toMatch(/\d+ of \d+/)
  expect(await stack.locator('.card').count()).toBe(0)
  await stack.locator('summary').press('Enter')
  await p.waitForFunction(
    (pos) => document.activeElement?.closest('.card')?.ariaPosInSet === String(pos),
    run[0] + 1
  )
  const card = '.virtual-results .card, .virtual-results summary'
  for (const fraction of [0.8, 0.25, 0.95, 0.08]) {
    await p
      .locator('.virtual-results')
      .evaluate(
        (el, fraction) =>
          scrollTo(0, scrollY + el.getBoundingClientRect().top + el.clientHeight * fraction),
        fraction
      )
    await waitForVisibleRows(p, card)
    expect(await p.locator('.virtual-results .card').count()).toBeLessThan(75)
  }
  await p.close()
}

async function liveCursors() {
  const p = await page()
  async function checkGrid(columns: number) {
    const layout = await p.locator('.feed-results').evaluate((feed) => {
      const cells = [...feed.querySelectorAll(':scope > ul > li:not(.feed-sponsor)')]
      const sponsors = feed.querySelectorAll('.feed-sponsor')
      const lastTop = cells.at(-1)!.getBoundingClientRect().top
      const spot = sponsors[0].getBoundingClientRect()
      const peers = cells
        .map((cell) => cell.getBoundingClientRect())
        .filter((box) => box.top === spot.top)
      return {
        lastRow: cells.filter((cell) => cell.getBoundingClientRect().top === lastTop).length,
        peers: peers.length,
        sponsors: sponsors.length,
        sameSize: peers.every(
          (box) => Math.abs(box.width - spot.width) < 1 && box.height === spot.height
        )
      }
    })
    expect(layout).toEqual({ lastRow: columns, peers: columns - 1, sponsors: 1, sameSize: true })
  }
  const cursors: number[] = []
  p.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/rss/search.json' && url.searchParams.has('after')) {
      const cursor = Number(url.searchParams.get('after'))
      if (cursor > 0) cursors.push(cursor)
    }
  })
  await p.goto('/rss')
  await p.waitForFunction(
    () => document.querySelectorAll('.feed-results > ul > li:not(.feed-sponsor)').length === 23
  )
  await checkGrid(3)
  await p.getByRole('button', { name: 'Load more' }).click()
  await p.waitForFunction(
    () => document.querySelectorAll('.feed-results > ul > li:not(.feed-sponsor)').length === 47
  )
  await checkGrid(3)
  await p.setViewportSize({ width: 820, height: 800 })
  await checkGrid(2)
  await p.setViewportSize({ width: 1400, height: 800 })
  await p.reload()
  await p.getByRole('button', { name: 'Load more' }).waitFor()
  cursors.length = 0
  await p.getByRole('switch', { name: 'Stack by source' }).click()
  const more = p.getByRole('button', { name: 'Load more' })
  const posts = p.locator('.feed-results .card[data-post-url]')
  await posts.nth(22).waitFor()
  expect(await posts.count()).toBe(23)
  const expected = (await (await p.request.get('/rss/posts.json')).json())
    .slice(0, 47)
    .map((post: { url: string }) => post.url)
  await more.click()
  await posts.nth(46).waitFor()
  expect(
    await posts.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-post-url')))
  ).toEqual(expected)
  await checkGrid(3)
  // Hold the third page while switching from normal rows to a measured window.
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await p.route('**/rss/search.json?**after=48', async (route) => {
    await gate
    await route.continue()
  })
  await p.getByRole('switch', { name: 'Infinite scroll' }).click()
  await more.scrollIntoViewIfNeeded()
  await p.locator('.rss-more-skeleton').waitFor()
  const anchor = await p.locator('.feed-results .card[data-post-url]').evaluateAll((cells) => {
    const found = cells.find(
      (cell) =>
        cell.getBoundingClientRect().top > 80 && cell.getBoundingClientRect().top < innerHeight
    )
    if (!found) throw Error('No visible article before the cursor append')
    return { url: found.getAttribute('data-post-url'), top: found.getBoundingClientRect().top }
  })
  release()
  const feed = p.locator('.feed-results[data-windowed=true]')
  await feed.waitFor()
  await waitForVisibleRows(p, '.feed-results .card[data-post-url]')
  const anchored = feed.locator('[data-post-url="' + anchor.url + '"]')
  const box = await anchored.boundingBox()
  expect(box).not.toBeNull()
  expect(Math.abs(box!.y - anchor.top)).toBeLessThan(12)
  await Promise.all([
    p.waitForResponse((response) => new URL(response.url()).searchParams.get('after') === '72'),
    more.scrollIntoViewIfNeeded()
  ])
  expect(cursors.slice(0, 3)).toEqual([24, 48, 72])
  await p.close()
}

async function feedWindows() {
  const p = await page()
  const total = pageSize * 10
  await p.addInitScript(
    ({ total, origin }) => {
      const saved = Array.from({ length: total }, (_, i) => ({
        title: 'Article ' + i,
        url: 'https://example.org/post/' + i,
        summary: 'Summary ' + i,
        published: new Date(1700000000000 - i * 60000).toISOString(),
        kind: i < 2 ? 'resource' : undefined,
        source:
          i < 2
            ? { name: 'CSBuddy', url: origin + '/resources', topic: 'Programming' }
            : {
                name: 'Publisher ' + Math.floor(i / 2),
                url: 'https://example.org/source/' + Math.floor(i / 2),
                topic: 'Programming'
              }
      }))
      localStorage.setItem('cs-resources-rss', JSON.stringify({ version: 0, state: { saved } }))
    },
    { total, origin }
  )
  await p.goto('/rss')
  await p.getByRole('button', { name: 'Saved', exact: true }).click()
  const more = p.getByRole('button', { name: 'Load more' })
  // Each group contains two articles. A fetch now reveals 24 groups.
  for (let groups = pageSize; groups < total / 2; groups += pageSize) await more.click()
  const feed = p.locator('.feed-results[data-windowed=true]')
  await feed.waitFor()
  await p.evaluate(() => scrollTo(0, 0))
  const stack = feed.locator('.source-stack[data-position="1"]')
  await stack.scrollIntoViewIfNeeded()
  const logo = await p.locator('header img').first().getAttribute('src')
  expect(await stack.locator('summary img.brand').getAttribute('src')).toBe(logo)
  expect(
    await feed.locator('.source-stack[data-position="3"] summary img[src="' + logo + '"]').count()
  ).toBe(0)
  expect(await stack.locator('.stack-meta').textContent()).not.toMatch(/\d+ of \d+/)
  expect(await stack.locator('.stack-dots > span').count()).toBe(2)
  expect(await p.locator('[aria-label="Animate previews"]').count()).toBe(0)
  await p.mouse.move(0, 0)
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await stack.locator('.stack-dots > span:nth-child(2)[data-active=true]').waitFor()
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await stack.locator('summary').press('Enter')
  const first = feed.locator('[data-post-url="https://example.org/post/0"]')
  await first.waitFor()
  await p.waitForFunction(
    () =>
      document.activeElement?.closest('.card')?.getAttribute('data-post-url') ===
      'https://example.org/post/0'
  )
  expect(await first.locator('img.brand').getAttribute('src')).toBe(logo)
  await p.waitForFunction(
    () => document.querySelector<HTMLImageElement>('.feed-results .card img.brand')?.naturalWidth
  )
  // Give ResizeObserver a stable layout before both keyboard and wheel input.
  async function waitForFeedLayout() {
    await feed.evaluate(async (el) => {
      let previous = ''
      let stableFrames = 0
      const deadline = performance.now() + 5000
      while (stableFrames < 5) {
        if (performance.now() > deadline) throw Error('Feed layout did not settle')
        await new Promise(requestAnimationFrame)
        const geometry = [
          el.clientWidth,
          el.clientHeight,
          el.getBoundingClientRect().top,
          el.lastElementChild?.getAttribute('data-index')
        ].join('/')
        stableFrames = previous === geometry ? stableFrames + 1 : 0
        previous = geometry
      }
    })
  }
  for (const view of ['Compact view', 'List view', 'Grid view']) {
    await p.getByRole('radio', { name: view }).click()
    await waitForFeedLayout()
    await p.keyboard.press('Control+End')
    await feed.locator('.source-stack[data-position="239"]').waitFor()
    expect(await feed.locator('.source-stack, .card').count()).toBeLessThan(75)
    await p.setViewportSize({ width: 390, height: 800 })
    await waitForFeedLayout()
    // Use browser input so the resize anchor yields to the reader's next gesture.
    await p.mouse.move(195, 400)
    const toMiddle = await feed.evaluate((el) =>
      Math.round(el.getBoundingClientRect().top + el.clientHeight / 2)
    )
    await p.mouse.wheel(0, toMiddle)
    await p.waitForFunction(() => {
      const el = document.querySelector('.feed-results')!
      const progress = -el.getBoundingClientRect().top / el.clientHeight
      return progress > 0.15 && progress < 0.85
    })
    await waitForVisibleRows(p, '.feed-results summary, .feed-results .card[data-post-url]')
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await p.mouse.wheel(0, -(await p.evaluate(() => document.documentElement.scrollHeight)))
    await p.waitForFunction(() => scrollY === 0)
    await first.waitFor()
    await p.setViewportSize({ width: 1400, height: 800 })
  }
  await p.close()
}
try {
  const carousel = await page()
  await carousel.emulateMedia({ reducedMotion: 'no-preference' })
  await carousel.addInitScript(() => {
    const state = {
      animate: false,
      stacked: true,
      saved: [
        'https://sqlbolt.com/',
        'https://awsworkshops.com/',
        'https://builder.aws.com/build/workshops'
      ]
    }
    localStorage.setItem('cs-resources', JSON.stringify({ version: 0, state }))
  })
  await carousel.goto('/resources')
  await carousel.waitForFunction(
    () => JSON.parse(localStorage.getItem('cs-resources')!).version === 2
  )
  const preferences = await carousel.evaluate(
    () => JSON.parse(localStorage.getItem('cs-resources')!).state
  )
  expect(preferences).not.toHaveProperty('animate')
  expect(preferences.saved).toEqual([
    'https://sqlbolt.com/',
    'https://builder.aws.com/build/workshops'
  ])
  expect(await carousel.locator('[aria-label="Animate previews"]').count()).toBe(0)
  const active = carousel.locator('.slide-dots [aria-current]')
  const initial = await active.getAttribute('aria-label')
  await carousel.waitForFunction(
    () => Number(document.querySelector('.pick-progress')?.getAnimations()[0]?.currentTime) > 100
  )
  await active.hover()
  await carousel.waitForFunction(
    () => document.querySelector('.pick-progress')?.getAnimations()[0]?.playState === 'paused'
  )
  await carousel.mouse.move(0, 0)
  await carousel.waitForFunction(
    (label) =>
      document.querySelector('.slide-dots [aria-current]')?.getAttribute('aria-label') !== label,
    initial
  )
  await carousel.getByLabel('Previous resource').click()
  expect(await active.getAttribute('aria-label')).toBe(initial)
  await carousel.getByLabel('Play slideshow').waitFor()
  for (const path of [
    '/resources/interactive?price=free&sort=1',
    '/resources/interactive/coding-exercises/free?q=missing-xyz-123',
    '/resources/interactive/coding-exercises?saved=1',
    '/resources/page/2'
  ]) {
    await carousel.goto(path)
    await carousel.locator('.sponsor-card + .spotlight').waitFor()
    await carousel
      .getByRole('combobox', { name: /Sort by/ })
      .first()
      .waitFor()
    expect(await carousel.locator('.sponsor-card + .spotlight').isVisible(), path).toBeTrue()
  }
  await carousel.close()
  const grouped = await page()
  const videos = '/resources/courses/video-courses'
  await grouped.goto(videos)
  await grouped.locator('.results[aria-busy=false]').waitFor()
  expect(await grouped.locator('.results > li').count()).toBe(pageSize)
  await grouped.getByLabel('Next page').click()
  await grouped.waitForURL('**' + videos + '/page/2')
  await grouped.locator('.results[aria-busy=false]').waitFor()
  const keys: [number, string][] = await (
    await grouped.request.get(
      '/collection-search.json?' + new URLSearchParams({ collection: videos, mode: 'keys' })
    )
  ).json()
  const win = sourcePage(
    keys.map(([, url]) => url),
    2,
    pageSize
  )
  const runs = sourceRuns(keys.slice(win.start, win.end).map(([, url]) => url))
  const visible = win.end - win.start - runs.reduce((sum, [, n]) => sum + n - 1, 0)
  expect(await grouped.locator('.results > li').count()).toBe(visible)
  const [start, members] = runs.find(([, length]) => length > pageSize)!
  const stack = grouped.locator('.results > .source-stack').filter({
    has: grouped.locator(
      'summary[aria-label="' +
        new URL(keys[win.start + start][1]).hostname.replace(/^www\./, '') +
        ', ' +
        members +
        ' resources"]'
    )
  })
  expect(await stack.locator('.card').count()).toBe(members)
  await stack.locator('summary').click()
  await stack.locator('details[open] .card').first().waitFor()
  expect(await grouped.locator('.results .card:visible, .results summary:visible').count()).toBe(
    visible + members - 1
  )
  await grouped.getByRole('switch', { name: 'Stack by source' }).click()
  await grouped.locator('.results[aria-busy=false]').waitFor()
  expect(await grouped.locator('.results .card').count()).toBe(pageSize)
  await grouped.getByRole('switch', { name: 'Stack by source' }).click()
  await grouped.locator('.results > .source-stack').first().waitFor()
  const collection = '/resources/games'
  await grouped.goto(collection)
  const slots = grouped.locator('.results > li')
  await grouped.waitForFunction(
    () =>
      document.querySelectorAll('.results > li').length === 24 &&
      document.querySelector('.results > .source-stack')
  )
  const links = () =>
    slots.locator('h2 a').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
  const editorialPage = async (page: number) => {
    const { rows }: { rows: Entry[] } = await (
      await grouped.request.get(
        '/collection-search.json?' +
          new URLSearchParams({ collection, page: String(page), mode: 'stacked' })
      )
    ).json()
    return rows.map(resourcePath)
  }
  const firstPage = await editorialPage(1)
  expect(await links()).toEqual(firstPage)
  await grouped.getByLabel('Next page').click()
  await grouped.waitForFunction(
    () =>
      document.querySelectorAll('.results > li').length === 24 && location.pathname.endsWith('/2')
  )
  const secondPage = await editorialPage(2)
  await grouped.waitForFunction(
    (href) => document.querySelector('.results h2 a')?.getAttribute('href') === href,
    secondPage[0]
  )
  expect(await links()).toEqual(secondPage)
  expect(secondPage.every((href) => !firstPage.includes(href))).toBe(true)
  await grouped.getByLabel('Previous page').click()
  await grouped.waitForFunction(
    (base) =>
      document.querySelectorAll('.results > li').length === 24 && location.pathname === base,
    collection
  )
  await grouped.waitForFunction(
    (href) => document.querySelector('.results h2 a')?.getAttribute('href') === href,
    firstPage[0]
  )
  expect(await links()).toEqual(firstPage)

  for (const [view, width] of [
    ['Grid view', 1400],
    ['List view', 390]
  ] as const) {
    await grouped.setViewportSize({ width, height: 800 })
    await grouped.getByRole('radio', { name: view }).click()
    const summary = grouped.locator('.results > .source-stack summary').first()
    await summary.press('Enter')
    await grouped.locator('.results > .source-stack details[open] .card').first().waitFor()
    expect(await links()).toEqual(firstPage)
    await grouped.reload()
    await summary.waitFor()
  }
  await grouped.getByRole('switch', { name: 'Infinite scroll' }).click()
  const virtual = grouped.locator('.virtual-results')
  const first = virtual.locator('[aria-posinset="1"] h2 a')
  expect(await first.getAttribute('href')).toBe(firstPage[0])
  await grouped.keyboard.press('End')
  await grouped.waitForFunction(() => {
    const windowed = document.querySelector('.virtual-results')
    const footer = document.querySelector('footer')
    return (
      !!windowed?.querySelector('.card, summary') &&
      footer!.getBoundingClientRect().top < innerHeight
    )
  })
  expect(await virtual.locator('.card, .source-stack').count()).toBeLessThan(75)
  await grouped.goto('/rss')
  const sponsor = grouped.getByRole('link', { name: 'Sponsor this spot' })
  for (const view of ['Grid view', 'List view', 'Compact view']) {
    await grouped.getByRole('radio', { name: view }).click()
    expect(await sponsor.getAttribute('href')).toBe('/sponsor#rss-spot')
  }
  await sponsor.click()
  await grouped.waitForURL('**/sponsor#rss-spot')
  await grouped.locator('#rss-spot').getByRole('heading', { name: 'RSS Feed card' }).waitFor()
  expect(await grouped.locator('#resources-spot .sponsor-card').getAttribute('href')).toBe(
    '#request'
  )
  for (const view of ['grid', 'list', 'compact']) {
    const preview = grouped.locator('#rss-spot [data-density="' + view + '"] a')
    expect(await preview.getAttribute('href')).toBe('#request')
  }
  await grouped.locator('#rss-spot [data-density="compact"] a').click()
  await grouped.waitForURL('**/sponsor#request')
  expect(
    await grouped
      .getByRole('link', { name: 'sametcn99@gmail.com', exact: true })
      .getAttribute('href')
  ).toContain('mailto:sametcn99@gmail.com?subject=CSBuddy%20sponsorship')
  await grouped.goto('/resources')
  await grouped.locator('.sponsor-card').click()
  await grouped.waitForURL('**/sponsor#resources-spot')
  await grouped.getByRole('heading', { name: 'Individuals', exact: true }).waitFor()
  await grouped.getByRole('heading', { name: 'Organizations', exact: true }).waitFor()
  expect(
    await grouped
      .getByRole('link', { name: 'Sponsor on GitHub', exact: true })
      .first()
      .getAttribute('href')
  ).toBe('https://github.com/sponsors/sametcn99')
  expect(await grouped.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
    true
  )
  await grouped.close()
  await agentHelp()
  await standaloneApiReference()
  await delayedKeyboardPage()
  await filteredPagination()
  await numberedPageJump()
  await archiveWindows()
  await liveCursors()
  await feedWindows()
  expect(errors).toEqual([])
  console.log(
    'Verified delayed pagination, catalog stack boundaries, deep scrolling, RSS expansion and responsive result windows.'
  )
} finally {
  await browser.close()
}
