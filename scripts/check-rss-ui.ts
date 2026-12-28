import { openDisplay, closeDisplay, displayClick } from './rss-controls'
import { expect } from 'bun:test'
import { chromium } from 'playwright'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 940 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  const bulk: string[] = []
  page.on('request', (req) => {
    if (['/rss/reader.json', '/rss/posts.json'].includes(new URL(req.url()).pathname))
      bulk.push(req.url())
  })
  await page.goto('/resource/leetcode.com')
  await page.getByRole('button', { name: 'Load more similar resources' }).click()
  await page.locator('.results .card').nth(11).waitFor()
  // The fixture publishes only a few catalog sources. Follow one card with
  // stacking enabled and verify that the reader opens on individual articles.
  const { resources } = await (await page.request.get('/rss/meta.json?resources=1')).json()
  const publisher = resources[0][0]
  await page.goto('/resources?' + new URLSearchParams({ q: publisher }))
  const filter = new URLSearchParams({ source: publisher })
  const rssLink = page.locator('.card a[href="/rss?' + filter + '"]').first()
  await rssLink.waitFor({ state: 'attached' })
  if (!(await rssLink.isVisible()))
    await page.locator('.source-stack').filter({ has: rssLink }).locator('summary').click()
  expect(await rssLink.getAttribute('aria-label')).toStartWith('View RSS posts from ')
  await rssLink.click()
  await page.waitForURL('**/rss?source=*')
  const articles = page.locator('.rss .card[data-post-url]')
  await articles.first().waitFor()
  const { rows } = await (await page.request.get('/rss/search.json?' + filter)).json()
  expect(
    await articles.evaluateAll((cards) => cards.map((card) => card.getAttribute('data-post-url')))
  ).toEqual(rows.map((row: { url: string }) => row.url))
  const extraSources = Array.from({ length: 45 }, (_, i) => [
    `https://fixture-publisher-${i + 1}.example/`,
    `Fixture publisher ${i + 1}`
  ])
  await page.route('**/rss/search.json?*mode=facets*', async (route) => {
    const response = await route.fetch()
    const publication = await response.json()
    await route.fulfill({
      json: {
        ...publication,
        sources: [...publication.sources, ...extraSources],
        topics: [...publication.topics, { name: 'Open Courseware', count: 1 }]
      }
    })
  })
  let directoryRequests = 0
  page.on('request', (req) => {
    if (new URL(req.url()).searchParams.get('mode') === 'facets') directoryRequests++
  })
  await page.goto('/rss')
  const cards = page.locator('.rss .card[data-post-url]')
  const first = cards.first()
  const results = page.locator('.rss .results')
  const button = (name: string) => page.locator('.rss').getByRole('button', { name, exact: true })
  const view = (name: string) => page.getByRole('radio', { name, exact: true })
  await button('Load more').waitFor()
  const stacks = page.getByRole('switch', { name: 'Stack by source' })
  await openDisplay(page)
  expect(await stacks.getAttribute('aria-checked')).toBe('true')
  expect(await view('Grid view').getAttribute('aria-checked')).toBe('true')
  await closeDisplay(page)
  // The sidebar reopens at 951px. Assert against actual space inside the reader.
  for (const width of [
    320, 360, 390, 440, 490, 511, 512, 540, 671, 685, 720, 768, 820, 950, 951, 1024, 1100, 1180,
    1280, 1366, 1440, 1680, 1920
  ]) {
    await page.setViewportSize({ width, height: 850 })
    const header = page.locator('.rss-header')
    const bounds = await header.evaluate((el) => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect()
      const tabs = rect('.filters')
      const options = rect('.rss-options')
      const mobile = el.clientWidth < 491
      return {
        fits:
          el.scrollWidth <= el.clientWidth + 1 &&
          Array.from(el.querySelectorAll('.rss-options button,.filters button')).every(
            (button) =>
              button.scrollWidth <= button.clientWidth + 1 &&
              (!mobile || button.getBoundingClientRect().height >= 44)
          ),
        aligned:
          el.clientWidth < 685
            ? options.top >= tabs.bottom
            : el.clientWidth < 830 || Math.abs(tabs.top - options.top) < 2,
        following: !!rect('a[href="/profile#following"]').width === el.clientWidth >= 830,
        compact: el.clientWidth < 830 || el.clientHeight <= 200
      }
    })
    expect(bounds, 'RSS header at ' + width + 'px').toEqual({
      fits: true,
      aligned: true,
      following: true,
      compact: true
    })
    expect(await header.locator('.rss-filter-strip button:visible').allInnerTexts()).toEqual([
      'Personal Blogs',
      'Hacker News',
      'DEV.to'
    ])
    if (width === 390 || width === 1440) {
      await openDisplay(page)
      const dialog = page.getByRole('dialog', { name: 'Display' })
      expect(await dialog.getAttribute('data-sheet')).toBe(String(width === 390))
      await closeDisplay(page)
      await button('More feed actions').click()
      const more = page.getByRole('dialog', { name: 'More feed actions' })
      await more.getByRole('link', { name: 'For publishers' }).waitFor()
      expect(await more.getByRole('link', { name: 'Following' }).isVisible()).toBe(width === 390)
      await more.getByRole('button', { name: 'Mark all as read' }).click()
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await page.locator('.rss-header button[aria-label="More feed actions"]:focus').waitFor()
    }
  }
  expect(directoryRequests).toBe(0)
  // The compact preview, publisher and post count must occupy separate cells.
  await displayClick(page, 'Compact view')
  const stack = results.locator('.source-stack summary').first()
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 940 })
    const separate = await stack.evaluate((el) => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect()
      const source = rect('.stack-source')
      const preview = rect('.stack-preview')
      const count = rect('.stack-meta')
      return (
        source.bottom <= preview.top &&
        source.right <= count.left &&
        (preview.right <= count.left || preview.top >= count.bottom) &&
        el.scrollWidth <= el.clientWidth
      )
    })
    expect(separate, 'Compact stack at ' + width + 'px').toBe(true)
  }
  await openDisplay(page)
  await view('Grid view').click()
  await stacks.click()
  await closeDisplay(page)
  const feed = await page.request.get('/rss/posts.json')
  expect(feed.ok()).toBeTruthy()
  const posts: { source: { name: string } }[] = await feed.json()
  const rssCount = posts.length
  expect(await page.locator('aside a[href="/rss"] span').innerText()).toBe(String(rssCount))
  // The All grid includes the sponsor in the visible total, while cursors count posts.
  const gridItems = cards.or(results.locator('.feed-sponsor'))
  expect(await results.locator('.feed-sponsor').count()).toBe(1)
  expect(await gridItems.count()).toBe(24)
  const details = first.getByRole('link', { name: /^Details for/ })
  async function checkActions(compact = false) {
    const layout = await first.evaluate((el) => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect()
      const link = rect('a[href^="/rss/post/"]')
      const save = rect('.bookmark')
      const share = rect('button[title="Share"]')
      const read = rect('.rss-toggle')
      const center = (r: DOMRect) => r.top + r.height / 2
      return {
        aligned:
          save.right <= share.left &&
          share.right <= read.left &&
          [share, read].every((r) => Math.abs(center(r) - center(save)) < 1),
        right: el.getBoundingClientRect().right - link.right < 24,
        top: link.bottom <= save.top && link.top < rect('h2').top,
        last: link.left >= read.right && Math.abs(center(read) - center(link)) < 1
      }
    })
    expect(layout).toEqual({ aligned: true, right: true, top: !compact, last: compact })
  }
  const date = first.locator('time.rss-post-date')
  const timestamp = await date.getAttribute('datetime')
  if (!timestamp) throw Error('Expected a publication date in the fixture')
  const dateLabel =
    new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'UTC'
    }).format(new Date(timestamp)) + ' UTC'
  // The stretched article link must leave the timestamp reachable by the pointer.
  await date.hover()
  expect(await date.evaluate((element) => element.matches(':hover'))).toBe(true)
  expect(await date.getAttribute('title')).toBe(dateLabel)
  await page.mouse.move(0, 0)
  await details.focus()
  await page.keyboard.press('Shift+Tab')
  const publisherFollow = first.locator('.follow-publisher')
  expect(await publisherFollow.evaluate((el) => el === document.activeElement)).toBeTrue()
  await page.keyboard.press('Shift+Tab')
  expect(await date.evaluate((el) => el === document.activeElement)).toBeTrue()
  const keyboardDate = first.locator('.rss-date-tip')
  await keyboardDate.waitFor()
  expect(await keyboardDate.innerText()).toBe(dateLabel)
  await date.evaluate((element) => element.blur())
  const scrollMode = page.getByRole('switch', { name: 'Infinite scroll' })
  const continuation: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    const after = url.searchParams.get('after')
    if (url.pathname === '/rss/search.json' && after && after !== '0') continuation.push(after)
  })
  const settleScroll = () =>
    page.evaluate(async () => {
      for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame)
    })
  await openDisplay(page)
  expect(await scrollMode.getAttribute('aria-checked')).toBe('false')
  await scrollMode.press('Space')
  expect(await scrollMode.getAttribute('aria-checked')).toBe('true')
  await closeDisplay(page)
  await settleScroll()
  expect(continuation).toEqual([])
  await button('Load more').scrollIntoViewIfNeeded()
  await gridItems.nth(47).waitFor()
  await settleScroll()
  expect(continuation).toEqual(['24'])
  await page.evaluate(() => scrollTo(0, 0))
  await settleScroll()
  await page.reload()
  await openDisplay(page)
  expect(await scrollMode.getAttribute('aria-checked')).toBe('true')
  await scrollMode.click()
  await closeDisplay(page)
  await button('Load more').scrollIntoViewIfNeeded()
  await settleScroll()
  expect(continuation).toEqual(['24'])
  expect(await gridItems.count()).toBe(24)
  await page.evaluate(() => scrollTo(0, 0))
  await page.route('**/rss/search.json?*after=*', (route) => route.fulfill({ status: 409 }), {
    times: 1
  })
  await button('Load more').click()
  await gridItems.nth(47).waitFor()
  expect(await gridItems.count()).toBe(48)
  const href = await first.locator('h2 a').getAttribute('href')
  if (!href) throw new Error('Missing article link')
  const title = await first.locator('h2').innerText()
  const search = page.getByRole('searchbox')
  const boundary = 'a'.repeat(199) + '😀'
  await search.fill(boundary + 'x')
  expect(await search.inputValue()).toBe(boundary)
  await search.fill('missing-post-0x783ac9')
  await page.getByText('No matching posts').waitFor()
  await search.fill(title.slice(0, 25))
  expect(await first.locator('h2 a').getAttribute('href')).toBe(href)
  await search.clear()
  await openDisplay(page)
  await view('Grid view').press('ArrowRight')
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('aria-label') === 'List view'
  )
  await page.keyboard.press('Space')
  await closeDisplay(page)
  await page.locator('.rss .results[data-view="list"]').waitFor()
  expect((await cards.locator('p').count()) > 0).toBeTruthy()
  const listBox = await first.boundingBox()
  if (!listBox) throw new Error('Expected listBox')
  await displayClick(page, 'Compact view')
  expect(await results.getAttribute('data-view')).toBe('compact')
  expect(await cards.locator('p').count()).toBe(0)
  const compactBox = await first.boundingBox()
  expect(compactBox && compactBox.height < listBox.height).toBeTruthy()
  await first.locator('.bookmark').click()
  await page.context().route(
    (url) => url.href === href,
    (route) => route.fulfill({ contentType: 'text/html', body: 'Article' })
  )
  const popup = page.waitForEvent('popup')
  await first.locator('h2 a').click()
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
  await displayClick(page, 'List view')
  await button('Unread').click()
  const openFilters = () => page.getByRole('button', { name: /^Filters/ }).click()
  const filters = page.getByRole('dialog', { name: 'Filters' })
  const views = page.getByRole('dialog', { name: 'Feed views' })
  const sourceNames = [...new Set(posts.map((post) => post.source.name))]
  const source = sourceNames[0]
  await openFilters()
  await filters
    .locator('.rss-source-option')
    .nth(sourceNames.length + extraSources.length - 1)
    .waitFor({ state: 'attached' })
  expect(await filters.locator('.rss-source-option').count()).toBe(
    sourceNames.length + extraSources.length
  )
  await filters.getByRole('button', { name: 'Open Courseware', exact: true }).waitFor()
  const sourceIndex = filters.getByRole('navigation', { name: 'Source index' })
  const jumpToF = sourceIndex.getByRole('button', { name: 'F', exact: true })
  const headingF = filters.getByRole('heading', { name: 'F', exact: true })
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await jumpToF.click()
    expect(await headingF.evaluate((el) => el === document.activeElement)).toBe(true)
    const top = (await sourceIndex.boundingBox())!.y
    await filters.locator('.rss-panel-body').evaluate((body) => body.scrollBy(0, 600))
    expect((await sourceIndex.boundingBox())!.y).toBeCloseTo(top, 0)
  }
  const lastSource = filters.getByRole('checkbox', { name: /^Fixture publisher 45 / })
  await lastSource.check()
  expect(await lastSource.isChecked()).toBe(true)
  await lastSource.uncheck()
  await filters.getByRole('searchbox', { name: 'Search sources' }).fill('Fixture publisher')
  expect(await sourceIndex.locator('button:enabled').allTextContents()).toEqual(['F'])
  await filters.getByRole('searchbox', { name: 'Search sources' }).fill(source)
  await filters
    .locator('.rss-source-option')
    .filter({ has: page.getByText(source, { exact: true }) })
    .getByRole('checkbox')
    .check()
  await filters.getByRole('button', { name: 'Apply filters' }).click()
  await first.waitFor()
  expect(
    (await cards.locator('strong').allInnerTexts()).every((name) => name === source)
  ).toBeTruthy()
  await openDisplay(page)
  expect(await stacks.count()).toBe(0)
  await closeDisplay(page)
  await button('Mark all as read').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Mark as read', exact: true }).click()
  await page.getByText('No matching posts').waitFor()
  await page.locator('.rss-filter-strip').getByRole('button', { name: 'Clear filters' }).click()
  await button('All').click()
  await first.waitFor()
  const topic = 'DEV.to'
  const strip = page.getByRole('group', { name: 'Feed filters' })
  const quickTopic = strip.getByRole('button', { name: topic, exact: true })
  await quickTopic.click()
  expect(await quickTopic.getAttribute('aria-pressed')).toBe('true')
  expect(await strip.locator('button').filter({ hasText: topic }).count()).toBe(1)
  await page.setViewportSize({ width: 390, height: 850 })
  expect(await quickTopic.isVisible()).toBe(true)
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual(['DEV.to'])
  await quickTopic.click()
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual([])
  await page.setViewportSize({ width: 1440, height: 940 })
  await quickTopic.click()
  await first.waitFor()
  expect(
    (await cards.locator('.details span').allInnerTexts()).every(
      (name) => name === 'Personal Blogs / Databases'
    )
  ).toBeTruthy()
  const hackerNews = strip.getByRole('button', { name: 'Hacker News', exact: true })
  await hackerNews.click()
  await strip.getByRole('button', { name: 'Personal Blogs', exact: true }).click()
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual([
    'DEV.to',
    'Hacker News',
    'Personal Blogs'
  ])
  await openFilters()
  await filters.getByRole('button', { name: 'Last 7 days', exact: true }).click()
  await filters.getByRole('button', { name: 'Apply filters' }).click()
  await button('Filters (4)').waitFor()
  await cards.nth(19).waitFor()
  expect(await cards.count()).toBe(20)
  const combined = page.url()
  await page.goBack()
  await button('Filters (3)').waitFor()
  await page.goForward()
  await button('Filters (4)').waitFor()
  expect(page.url()).toBe(combined)
  await strip.getByRole('button', { name: 'Clear filters' }).click()
  await openFilters()
  const beforeApply = page.url()
  const sourceSearch = filters.getByRole('searchbox', { name: 'Search sources' })
  for (const name of sourceNames.slice(0, 2)) {
    await sourceSearch.fill(name)
    await filters
      .locator('.rss-source-option')
      .filter({ has: page.getByText(name, { exact: true }) })
      .getByRole('checkbox')
      .check()
  }
  await filters.getByRole('button', { name: 'Last 30 days' }).click()
  expect(page.url()).toBe(beforeApply)
  await filters.getByRole('button', { name: 'Apply filters' }).click()
  expect(new URL(page.url()).searchParams.getAll('source')).toHaveLength(2)
  const savedUrl = page.url()
  await button('Feed views').click()
  await views.getByLabel('Save current view').fill('Weekend reading')
  await views.getByRole('button', { name: 'Save view' }).click()
  await views.getByRole('button', { name: 'Weekend reading', exact: true }).waitFor()
  await views.getByRole('button', { name: /^Morning briefing/ }).click()
  expect(new URL(page.url()).searchParams.get('view')).toBe('unread')
  expect(new URL(page.url()).searchParams.get('days')).toBe('1')
  await page.reload()
  await button('Feed views').click()
  await views.getByRole('button', { name: 'Weekend reading', exact: true }).click()
  expect(page.url()).toBe(savedUrl)
  await page.goBack()
  await button('Unread').waitFor()
  expect(await button('Unread').getAttribute('aria-pressed')).toBe('true')
  await button('Feed views').click()
  await views.getByRole('button', { name: 'Delete view Weekend reading' }).click()
  await views.getByText('No saved views yet.').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.rss-filter-strip').getByRole('button', { name: 'Clear filters' }).click()
  await button('All').click()
  await openFilters()
  const subjects = filters.getByRole('group', { name: 'Personal Blogs', exact: true })
  const parent = filters.getByRole('button', { name: 'Personal Blogs', exact: true })
  const databases = subjects.getByRole('button', { name: 'Databases', exact: true })
  await parent.click()
  await databases.click()
  expect(await parent.getAttribute('aria-pressed')).toBe('false')
  await subjects.getByRole('button', { name: 'Systems Programming', exact: true }).click()
  expect(await subjects.locator('button[aria-pressed=true]').count()).toBe(2)
  await parent.click()
  expect(await subjects.locator('button[aria-pressed=true]').count()).toBe(0)
  await filters.getByRole('button', { name: 'Apply filters' }).click()
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual(['Personal Blogs'])
  await page.setViewportSize({ width: 320, height: 850 })
  await strip.getByRole('button', { name: /^\+\d+ more/ }).click()
  await filters.getByText('Selected filters').waitFor()
  await databases.click()
  await page.keyboard.press('Escape')
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual(['Personal Blogs'])
  await page.setViewportSize({ width: 1440, height: 940 })
  await strip.getByRole('button', { name: 'Databases', exact: true }).click()
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual(['Personal Blogs / Databases'])
  await first.getByText('Personal Blogs / Databases', { exact: true }).waitFor()
  await strip.getByRole('button', { name: 'Remove filter Personal Blogs / Databases' }).click()
  await page.locator('#rss-filters:focus').waitFor()
  const dev = strip.getByRole('button', { name: 'DEV.to', exact: true })
  await dev.click()
  await first.getByText('Personal Blogs / Databases', { exact: true }).waitFor()
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual(['DEV.to'])
  await page.setViewportSize({ width: 390, height: 940 })
  await openFilters()
  expect(
    await filters.getByRole('button', { name: 'DEV.to', exact: true }).getAttribute('aria-pressed')
  ).toBe('true')
  await filters.getByRole('button', { name: 'Reset filters' }).click()
  await filters.getByRole('button', { name: 'Apply filters' }).click()
  await button('Feed views').click()
  await views.getByRole('button', { name: /^DEV\.to today/ }).click()
  expect(new URL(page.url()).searchParams.get('days')).toBe('1')
  expect(await dev.getAttribute('aria-pressed')).toBe('true')
  await first.getByText('Personal Blogs / Databases', { exact: true }).waitFor()
  await page.setViewportSize({ width: 1440, height: 940 })
  await button('Feed views').click()
  await views.getByRole('button', { name: /^Databases Last 30 days/ }).click()
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual(['Personal Blogs / Databases'])
  expect(new URL(page.url()).searchParams.get('days')).toBe('30')
  await first.getByText('Personal Blogs / Databases', { exact: true }).waitFor()
  await page.locator('.rss-filter-strip').getByRole('button', { name: 'Clear filters' }).click()
  await page.getByRole('button', { name: 'Sort posts' }).click()
  await first.waitFor()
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
      await displayClick(page, name)
      await checkActions(name === 'Compact view')
      expect(await details.innerText()).toBe(width <= 440 ? '' : 'Details')
      expect(await details.locator('svg').isVisible()).toBe(true)
      if (width <= 440 || name === 'Compact view') {
        const fits = await first.locator('h2 a span').evaluate((el) => {
          const original = el.textContent
          el.textContent = 'An unusually long article headline '.repeat(12)
          const singleLine =
            el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))
          const clipped =
            el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis'
          el.textContent = original
          return singleLine && clipped
        })
        expect(fits, name + ' title at ' + width + 'px').toBe(true)
      }
      expect(
        await results.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
      ).toBe(expected)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${name} at ${width}px`
      ).toBeTruthy()
    }
  }
  await page.getByRole('button', { name: 'Sort posts' }).click()
  await openFilters()
  await filters.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
  })
  const panel = await filters.boundingBox()
  expect(panel && panel.y > 0 && panel.width === 320 && panel.y + panel.height <= 850).toBeTruthy()
  await page.keyboard.press('Escape')
  await page.getByLabel('Open navigation').click()
  const mobileCount = page.getByRole('dialog').locator('a[href="/rss"] span')
  expect(await mobileCount.innerText()).toBe(String(rssCount))
  const drawer = page.getByRole('dialog')
  await drawer.locator('summary[aria-label="Articles & research subcategories"]').click()
  const expandBlogs = drawer.locator('summary[aria-label="Personal Blogs subtopics"]')
  const databaseLink = drawer.locator('a[href$="/personal-blogs/databases"]')
  const currentUrl = page.url()
  await expandBlogs.click()
  expect(await databaseLink.isVisible()).toBe(true)
  expect(page.url()).toBe(currentUrl)
  await expandBlogs.press('Enter')
  expect(await databaseLink.isVisible()).toBe(false)
  // Older saved articles must survive even when the live feed is unavailable.
  await page.route('**/rss/search.json?*mode=facets*', (route) => route.abort(), { times: 1 })
  await page.reload()
  await button('Filters').click()
  await filters.getByRole('button', { name: 'Retry publishers' }).waitFor()
  expect(await cards.count()).toBe(24)
  await filters.getByRole('button', { name: 'Retry publishers' }).click()
  await filters.locator('.rss-source-option').first().waitFor()
  await page.keyboard.press('Escape')
  await button('Load more').waitFor()
  await page.route('**/rss/search.json?*after=*', (route) => route.abort())
  await button('Load more').click()
  await button('Retry').waitFor()
  expect(await cards.count()).toBe(24)
  await button('Saved').click()
  expect(await first.locator('h2 a').getAttribute('href')).toBe(href)
  await first.locator('.bookmark').click()
  await page.getByText('No saved posts yet').waitFor()
  await page.unroute('**/rss/search.json?*after=*')
  await page.goto('/rss?view=unread&q=python&topic=DEV.to&days=7&sort=old')
  await strip.getByRole('button', { name: 'Clear filters' }).click()
  expect(new URL(page.url()).searchParams.toString()).toBe('q=python&sort=old&view=unread')
  await button('Most Opened').click()
  await page.getByRole('combobox', { name: 'Most opened period' }).waitFor()
  await button('All').click()
  await button('Sort posts · Oldest first').waitFor()
  await page.goto('/rss?view=most-read&window=7d')
  await page.getByRole('combobox', { name: 'Most opened period' }).selectOption('24h')
  await page.waitForURL((url) => url.searchParams.get('window') === '24h')
  await page.goto('/rss')
  await first.waitFor()
  const path = await details.getAttribute('href')
  if (!path?.startsWith('/rss/post/')) throw Error('Missing Details URL')
  await page.addInitScript(() => {
    const events: string[] = []
    const original = window.fetch.bind(window)
    window.fetch = Object.assign((url: RequestInfo | URL, options?: RequestInit) => {
      if (typeof url === 'string' && url.startsWith('/api/rss/events?')) {
        const params = new URL(url, location.origin).searchParams
        events.push(params.get('via')!)
        if (params.get('via') === 'view') {
          const views = JSON.parse(sessionStorage.getItem('test-article-views') ?? '[]')
          sessionStorage.setItem('test-article-views', JSON.stringify([...views, params.get('id')]))
        }
        document.documentElement.dataset.rssEvents = events.join(',')
        return Promise.resolve(
          new Response(null, { status: 204, headers: { 'x-article-opens': '1234' } })
        )
      }
      return original(url, options)
    }, window.fetch)
  })
  await details.click()
  await page.waitForURL('**' + path)
  expect(await page.locator('meta[name=robots]').getAttribute('content')).toBe('noindex, follow')
  await page.getByRole('heading', { name: /^More from / }).waitFor()
  const original = await page
    .getByRole('link', { name: 'Read original article' })
    .getAttribute('href')
  expect(original).toBe('/go/' + path.split('/').at(-1) + '?via=detail')
  const resourceLink = page.getByRole('link', { name: 'View resource', exact: true })
  const resourceHref = await resourceLink.getAttribute('href')
  if (!resourceHref?.startsWith('/resource/')) throw Error('Missing catalog resource link')
  const sourceFilter = await page
    .locator('article a[href^="/rss?source="]')
    .first()
    .getAttribute('href')
  const sourceAddress = new URL(sourceFilter!, baseURL).searchParams.get('source')
  const { all } = await import('../shared/catalog')
  const entry = all.find((row) => row.url === sourceAddress)
  if (!entry) throw Error('Missing fixture resource')
  expect(resourceHref).toBe('/resource/' + (entry.canonicalSlug ?? entry.slug))
  expect(await resourceLink.getAttribute('target')).toBeNull()
  expect((await page.request.get(resourceHref)).status()).toBe(200)
  const activity = page.getByRole('status', { name: 'Article activity since publication' })
  const totals = () =>
    activity
      .locator('strong')
      .allTextContents()
      .then((values) => values.map((v) => Number(v.replaceAll(',', ''))))
  await page.locator('html[data-rss-events="view"]').waitFor()
  const [opens, saves, shares] = await totals()
  expect(opens).toBe(1234)
  expect(await activity.innerText()).toContain(opens === 1 ? 'open' : 'opens')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Saved', exact: true }).click()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  expect(await totals()).toEqual([opens, saves + 1, shares])
  const share = page.getByRole('button', { name: /^Share / })
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => {
        throw new DOMException('Cancelled', 'AbortError')
      }
    })
  )
  await share.click()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw Error('Blocked')
        }
      }
    })
  })
  await share.click()
  await page.locator('[data-notice=error]').waitFor()
  expect(await page.locator('html').getAttribute('data-rss-events')).toBe('view,save')
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => {} })
  )
  await share.click()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => {} }
    })
  })
  await share.click()
  await page.locator('[data-notice=success]').filter({ hasText: 'Article link copied' }).waitFor()
  expect(await page.locator('html').getAttribute('data-rss-events')).toBe('view,save,share,share')
  expect(await totals()).toEqual([opens, saves + 1, shares + 2])
  // Cancelling the link must neither change the total nor submit a publisher action.
  const originalLink = page.getByRole('link', { name: 'Read original article' })
  await originalLink.evaluate((link) =>
    link.addEventListener('click', (event) => event.preventDefault(), { once: true })
  )
  await originalLink.click()
  expect(await totals()).toEqual([opens, saves + 1, shares + 2])
  expect(await page.locator('html').getAttribute('data-rss-events')).toBe('view,save,share,share')
  // Each recommendation credits its destination once, including across full page navigations.
  const viewed = [path.split('/').at(-1)!]
  for (const area of ['aside', 'section']) {
    const card = page.locator('main ' + area + ' a[href^="/rss/post/"]').first()
    const target = await card.getAttribute('href')
    if (!target?.startsWith('/rss/post/')) throw Error('Missing recommended article')
    viewed.push(target.split('/').at(-1)!)
    await card.click()
    await page.waitForURL('**' + target)
    await page.locator('html[data-rss-events="view"]').waitFor()
    expect(
      await page.evaluate(() => JSON.parse(sessionStorage.getItem('test-article-views')!))
    ).toEqual(viewed)
  }
  await page.goto('/rss?view=saved')
  await first.waitFor()
  expect(await first.locator('h2 a').getAttribute('href')).toBe(href)
  expect(bulk).toStrictEqual([])
  // A worker-verified endpoint without a pin must be identical on the page and in OPML.
  const reader = await browser.newPage({ baseURL })
  reader.on('pageerror', (e) => errors.push(e.message))
  const writers = await (await reader.request.get('/profile/index.json')).json()
  const discovered = 'https://example.org/feed/0'
  const writer = writers.find((r: { feed?: string }) => r.feed === discovered)
  expect(writer).toBeDefined()
  const directory = await (await reader.request.get('/profile/library.json')).json()
  const resource = directory.find((r: { url: string }) => r.url === writer.url)
  await reader.goto('/resource/' + resource.slug)
  expect(await reader.getByRole('link', { name: 'Open original feed' }).getAttribute('href')).toBe(
    discovered
  )
  await reader.locator('.detail-tools .follow-publisher').click()
  await reader.locator('.detail-tools .follow-publisher[aria-pressed=true]').waitFor()
  await reader.goto('/profile#transfer')
  const download = reader.waitForEvent('download')
  await reader.getByRole('button', { name: 'Export OPML (1 of 1)' }).click()
  const xml = await Bun.file(await (await download).path()).text()
  expect(xml).toContain('xmlUrl="' + discovered + '"')
  // Simulate another catalog page sharing the same feed. Import must target the original.
  const alias = writers.find((r: { url: string }) => r.url !== writer.url)
  await reader.route('**/profile/index.json', (route) =>
    route.fulfill({ json: [writer, { ...alias, feed: discovered }] })
  )
  await reader.reload()
  await reader.getByRole('button', { name: 'Export OPML (1 of 1)' }).waitFor()
  await reader.locator('.portable input[type=file]').setInputFiles({
    name: 'subscriptions.opml',
    mimeType: 'application/xml',
    buffer: Buffer.from(xml)
  })
  await reader.getByText(/0 new subscriptions .*0 unsupported .*1 already followed/).waitFor()
  await reader.close()
  expect(errors).toStrictEqual([])
  console.log(
    'Verified RSS reader navigation, filters, external links, persistence and responsive layouts.'
  )
} finally {
  await browser.close()
}
