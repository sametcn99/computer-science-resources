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
  await noOverflow()
  const illustration = page.getByRole('img', { name: /Personal computers evolve/ })
  await illustration.waitFor()
  expect(await illustration.locator('[data-part^="burst-"]').count()).toBe(0)
  const laptop = illustration.locator('[data-part="deck"]')
  expect(await laptop.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
  for (const part of ['workspaces', 'editor', 'shell', 'activity']) {
    expect(
      await illustration
        .locator('[data-part="' + part + '"]')
        .evaluate((el) => el.getBoundingClientRect().width)
    ).toBeGreaterThan(0)
  }
  expect(await illustration.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await button('Pause computer evolution').click()
  await button('Resume computer evolution').waitFor()
  await page.waitForFunction(
    () =>
      document.querySelector('svg [data-part="hinge"]')?.getAnimations()[0]?.playState === 'paused'
  )
  const bursts = illustration.locator('[data-part^="burst-"]')
  await bursts.first().waitFor({ state: 'attached' })
  expect(await bursts.count()).toBe(5)
  const silhouettes = await bursts.evaluateAll((nodes) =>
    nodes.map((node) => node.querySelector('[data-part^="cloud-"] use')?.getAttribute('transform'))
  )
  expect(new Set(silhouettes).size).toBe(5)
  const lid = await illustration.locator('[data-part="hinge"]').evaluate((el) => {
    const track = el.getAnimations()[0]
    const { delay = 0, duration } = track.effect!.getTiming()
    const saved = track.currentTime
    const poses = [0, 0.5, 1].map((progress) => {
      track.currentTime = delay + progress * Number(duration)
      const matrix = new DOMMatrix(getComputedStyle(el).transform)
      return [matrix.d, matrix.e, matrix.f]
    })
    track.currentTime = saved
    return poses
  })
  expect(lid[0][0]).toBeLessThan(0)
  expect(lid[1][0]).toBeGreaterThan(0)
  expect(lid[2][0]).toBeGreaterThan(1)
  for (const [, x, y] of lid) expect([x, y]).toEqual([0, 0])
  for (const part of ['front-edge', 'side-edge']) {
    const thickness = await illustration.locator(`[data-part="${part}"]`).evaluate((edge) => {
      const track = edge.getAnimations()[0]
      const { delay = 0, duration } = track.effect!.getTiming()
      const saved = track.currentTime
      const samples = [0, 0.5, 1].map((progress) => {
        track.currentTime = delay + progress * Number(duration)
        return new DOMMatrix(getComputedStyle(edge).transform).d
      })
      track.currentTime = saved
      return samples
    })
    expect(thickness[0]).toBeGreaterThan(thickness[1])
    expect(thickness[1]).toBeGreaterThan(thickness[2])
    expect(thickness[2]).toBe(1)
  }
  // The final activity track ends at 8.81s. Sample each frame so a slow
  // locator retry cannot miss the transition inside the ten-second budget.
  const finalTrack = await illustration.locator('[data-part="activity"]').evaluate((el) => {
    const track = el.getAnimations()[0]
    return {
      paused: track.playState === 'paused',
      end: track.effect!.getComputedTiming().endTime,
      rate: track.playbackRate
    }
  })
  expect(finalTrack.paused).toBeTrue()
  expect(finalTrack.end).toBeLessThanOrEqual(10000)
  expect(finalTrack.rate).toBe(1)
  await button('Resume computer evolution').click()
  await page.waitForFunction(
    () =>
      !!document.querySelector<HTMLButtonElement>('button[aria-label="Replay computer evolution"]')
        ?.offsetWidth,
    undefined,
    { polling: 'raf', timeout: 10000 }
  )
  expect(await button('Replay computer evolution').isVisible()).toBeTrue()
  expect(await laptop.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
  const session = illustration.locator('[data-part="session"]')
  const graph = session.locator('polyline')
  const initialPoints = await graph.getAttribute('points')
  await session.getByText('git status -sb', { exact: false }).waitFor()
  expect(await graph.getAttribute('points')).not.toBe(initialPoints)
  await button('Pause desktop animation').click()
  await button('Resume desktop animation').waitFor()
  const paused = await session.innerHTML()
  await page.waitForTimeout(350)
  expect(await session.innerHTML()).toBe(paused)
  await button('Resume desktop animation').click()
  await session.getByText('## main').waitFor()
  await button('Replay computer evolution').click()
  await session.waitFor({ state: 'detached' })
  await button('Pause computer evolution').waitFor()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('button[aria-label$=" computer evolution"]').waitFor({ state: 'detached' })
  expect(await illustration.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  expect(await page.getByText('Community curated').count()).toBe(0)
  const previews = page.locator('main section [aria-live=polite]')
  await button('Python').click()
  expect(await previews.nth(0).locator('a[href^="/resource/"]').count()).toBe(3)
  expect(await previews.nth(0).textContent()).toContain('Python')
  await button('Unread').click()
  expect(await previews.nth(1).textContent()).not.toContain('Hacker News')
  await button('Saved').click()
  expect(await previews.nth(1).textContent()).toContain('Hacker News')
  const bot = page.locator('#discord-bot')
  if (await bot.count()) {
    for (const [channel, sample] of [
      ['#frontend', 'React'],
      ['#ai-news', 'transformer'],
      ['#weekly', 'Weekly Most Read'],
      ['#backend', 'PostgreSQL']
    ]) {
      await bot.getByRole('button', { name: channel }).click()
      expect(await bot.locator('[aria-live]').textContent()).toContain(sample)
      await noOverflow()
    }
    expect(await bot.locator('a[href^="https://discord.com/oauth2/authorize"]').count()).toBe(1)
  }
  await button('Discord').click()
  expect(
    await page.getByRole('region', { name: 'Connections' }).locator('[aria-live]').textContent()
  ).toContain('Show HN')
  await button('Slack').click()
  expect(
    await page.getByRole('region', { name: 'Connections' }).locator('[aria-live]').textContent()
  ).toContain('Monday at 09:00')
  await page.locator('a[href="#ai-agents"]').click()
  const agentTour = page.locator('#ai-agents')
  await agentTour.waitFor()
  for (const [task, tool] of [
    ['Study plan', 'get_resource_details'],
    ['Compare courses', 'get_resource_details_batch'],
    ['RSS brief', 'search_rss_posts'],
    ['Telegram digest', 'draft_rss_connection']
  ]) {
    await button(task).click()
    await agentTour.getByText(tool, { exact: true }).waitFor()
    await agentTour.getByText('Full prompt').click()
    expect(await agentTour.locator('details p').textContent()).toContain(tool)
    await noOverflow()
  }
  expect(await agentTour.getByRole('link').getAttribute('href')).toBe('/agents')
  await page.evaluate(() => history.replaceState(history.state, '', '/'))
  expect(
    await previews.evaluateAll(
      (nodes) => nodes.flatMap((node) => node.getAnimations({ subtree: true })).length
    )
  ).toBe(0)
  await noOverflow()
  await page.evaluate(() => window.scrollTo(0, 0))
  await button('Open navigation').click()
  const links = page.locator('[role=dialog] nav a')
  expect(await links.first().getAttribute('href')).toBe('/')
  expect(await links.first().getAttribute('aria-current')).toBe('page')
  await button('Close navigation').click()
  await page.setViewportSize({ width: 1440, height: 900 })
  const home = page.locator('aside a[href="/"]')
  await home.waitFor()
  await page.getByRole('link', { name: 'Browse resources', exact: true }).first().click()
  await first.waitFor()
  await page.locator('aside a[href="/resources"][aria-current=page]').waitFor()
  await home.click()
  await page.waitForURL('**/')
  await page.locator('aside a[href="/"][aria-current=page]').waitFor()
  const searchBox = page.getByRole('combobox')
  const boundary = 'a'.repeat(199) + '😀'
  await searchBox.fill(boundary + 'x')
  expect(await searchBox.inputValue()).toBe(boundary)
  await searchBox.fill('sql')
  await searchBox.press('Enter')
  await page.waitForURL('**/resources?q=sql')
  await first.waitFor()
  await page.locator('aside a[href="/resources"]').click()
  await page.waitForURL('**/resources')
  await page.setViewportSize({ width: 390, height: 844 })
  console.log('Verified mobile Home, desktop sidebar, archive navigation and global search.')
  await page.goto('/resources')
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
  const savedToast = page.locator('[data-notice=success]')
  await savedToast.waitFor()
  await noOverflow()
  await savedToast.getByRole('button', { name: 'Dismiss notification' }).press('Escape')
  await savedToast.waitFor({ state: 'detached' })
  requests.length = 0
  const toggleSaved = button('Saved')
  const transfer = button('Import & export')
  expect(await page.locator('a[href="/saved"]').count()).toBe(0)
  await toggleSaved.click()
  await page.waitForURL('**/resources?saved=1')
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
  await first.getByRole('link', { name: 'SQLBolt', exact: true }).waitFor()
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
  await first.getByRole('link', { name: 'SQLBolt', exact: true }).waitFor()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('aside a[href="/resources"]').click()
  await page.locator('.saved-filter[aria-pressed=false]').waitFor()
  expect(new URL(page.url()).search).toBe('')
  await page.setViewportSize({ width: 320, height: 780 })
  console.log('Verified mobile detail actions, Saved filtering, history, undo and JSON merge.')
  await page.goto('/resources?q=beginner+SQL+joins+lab&price=free')
  const retry = page.getByRole('button', { name: /Try “SQL beginner”/ })
  await retry.waitFor()
  expect((await retry.boundingBox())!.y).toBeLessThan(730)
  await retry.click()
  await first.waitFor()
  expect(new URL(page.url()).searchParams.get('q')).toBe('SQL beginner')
  expect(new URL(page.url()).searchParams.get('price')).toBe('free')
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
  await button('Ask your AI agent').click()
  await page.getByLabel(/Include public scope/).check()
  await button('Copy prompt with URL').first().click()
  const dialogToast = page.getByRole('dialog').locator('[data-notice=success]')
  await dialogToast.waitFor()
  await button('Copy prompt with URL').first().click()
  expect(await dialogToast.count()).toBe(1)
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('price free')
  expect(copied).not.toContain('q=')
  await page.keyboard.press('Escape')
  await button('Pin for later').click()
  await page.goBack()
  await page.getByText('No matching resources').waitFor()
  await page.goto('/resources')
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
  await page.setViewportSize({ width: 1440, height: 670 })
  await page.goto('/docs/rss-connections#management-api')
  const outline = page.locator('aside nav[aria-label="On this page"]')
  const activeLink = (id: string) => outline.locator(`a[aria-current="location"][href="#${id}"]`)
  await activeLink('management-api').waitFor()
  const colors = await outline.evaluate((nav) =>
    ['a[aria-current]', 'a:not([aria-current])'].map(
      (selector) => getComputedStyle(nav.querySelector(selector)!).color
    )
  )
  expect(colors[0]).not.toBe(colors[1])
  await outline.locator('a[href="#create-a-connection"]').click()
  await activeLink('create-a-connection').waitFor()
  await page.evaluate(() => window.scrollTo(0, 0))
  await activeLink('personal-feeds').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByText('On this page', { exact: true }).filter({ visible: true }).click()
  const mobileOutline = page.locator('details nav[aria-label="On this page"]')
  await mobileOutline.locator('a[href="#schedule-deliveries"]').click()
  await mobileOutline.locator('a[aria-current="location"][href="#schedule-deliveries"]').waitFor()
  await noOverflow()
  expect(failures).toEqual([])
  console.log('Verified active documentation links on desktop and mobile.')

  const rankingRows = Array.from({ length: 6 }, (_, i) => ({
    articleId: 'sample-' + i,
    expiresAt: Date.now() + 60000,
    opens: 6 - i,
    url: 'https://example.org/' + i,
    title: 'Sample story ' + i,
    summary: 'Feed summary',
    source: { name: 'Publisher', url: 'https://example.org/', topic: 'Engineering' }
  }))
  await page.route('**/rss/most-read.json?*', (route) =>
    route.fulfill({
      json: {
        rows: route.request().url().endsWith('24h') ? rankingRows.slice(1, 3) : rankingRows
      }
    })
  )
  await page.goto('/')
  const ranking = page.locator('section[aria-labelledby=most-read]')
  await ranking.getByText('Sample story 0', { exact: false }).waitFor()
  expect(await ranking.locator('li').count()).toBe(5)
  await noOverflow()
  await ranking.getByRole('button', { name: 'Last 24 hours' }).click()
  await ranking.locator('[aria-busy=false]').waitFor()
  expect(await ranking.locator('li').count()).toBe(2)
  expect(
    await ranking.getByRole('link', { name: 'Details for Sample story 1' }).getAttribute('href')
  ).toBe('/rss/post/sample-1')
  expect(await ranking.getByText('View all most read articles').getAttribute('href')).toBe(
    '/rss?view=most-read&window=24h'
  )
  expect(failures).toEqual([])
  console.log('Verified homepage rankings, article details and period selection.')
} finally {
  await browser.close()
}
