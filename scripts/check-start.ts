import { unzipSync } from 'fflate'
import { chromium, type Page } from 'playwright'
import { expect } from 'bun:test'
import { localTestOrigin } from './webmcp-browser'
import { tools, workerIds } from '../web/app/tools/registry'
import { config } from '../web/app/tools/config'
import { reportLinks } from '../web/app/issue-links'
import { defaults, startKey } from '../web/app/start/preferences'
import { exportStart } from '../web/app/start/transfer'
import { widgetIds } from '../web/app/start/widget-registry'

const baseURL = localTestOrigin(3000)
const browser = await chromium.launch()
const ctx = await browser.newContext({
  baseURL,
  viewport: { width: 1360, height: 960 },
  reducedMotion: 'reduce'
})
ctx.setDefaultTimeout(8000)
const errors: string[] = []
const requests: string[] = []
const marker = 'StartOnlyLocalItem77'
ctx.on('request', (r) => requests.push(r.url() + ' ' + (r.postData() ?? '')))
ctx.on('page', (p) => {
  p.on('pageerror', (error) => errors.push(error.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error' && /hydrat|React error/i.test(msg.text())) errors.push(msg.text())
  })
})
const page = await ctx.newPage()
const button = (name: string, p: Page = page) => p.getByRole('button', { name, exact: true })
const widget = (id: string) => page.locator('[data-widget="' + id + '"]')
const dialog = page.getByRole('dialog', { name: 'Customize Start' })
const shot = async (label: string) => {
  await page.evaluate(() => document.fonts.ready)
  if (Bun.env.START_SHOTS)
    await page.screenshot({ path: Bun.env.START_SHOTS + '/' + label + '.png', fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
const start = async () => {
  await page.goto('/start')
  await button('Hide personal items').waitFor()
  await page.getByText('Offline test article 0', { exact: true }).first().waitFor()
}
const settings = () =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), startKey)
const customize = async () => {
  await button('Customize Start').click()
  await dialog.waitFor()
}
async function close() {
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
}
// An obsolete publication must disappear even when its replacement fails.
// This also exercises a fresh profile independently of the main test context.
async function checkRecovery() {
  const isolated = await browser.newContext({
    baseURL,
    reducedMotion: 'reduce',
    viewport: { width: 360, height: 800 }
  })
  isolated.setDefaultTimeout(9000)
  try {
    const tab = await isolated.newPage()
    tab.on('pageerror', (e) => errors.push(e.message))
    const click = (name: string) => button(name, tab).click()
    let drop = true
    let versions = 0
    await tab.route('**/discovery/brief.json*', async (route) => {
      const params = new URL(route.request().url()).searchParams
      if (params.get('part') === 'resources') {
        versions++
        return route.fulfill({ status: 409 })
      }
      if (versions && drop) {
        drop = false
        return route.fulfill({ status: 503 })
      }
      const result = await route.fetch()
      const json = await result.json()
      json.posts[0].title = 'Publication ' + versions
      await route.fulfill({ json })
    })
    await tab.goto('/start')
    const story = (n: number) => tab.getByText('Publication ' + n, { exact: true }).first()
    await story(0).waitFor()
    await tab.locator('[data-widget=recent]').scrollIntoViewIfNeeded()
    await click('Load more resources')
    await tab.getByText(/Couldn’t refresh public items/).waitFor()
    expect(await story(0).count()).toBe(0)
    expect(await tab.getByText(/Refreshed both lists/).count()).toBe(0)
    await click('Retry')
    await story(1).waitFor()
    await click('Load more resources')
    await tab.getByText(/Refreshed both lists/).waitFor()
    await story(2).waitFor()
    expect(await story(1).count()).toBe(0)
    await tab.evaluate((key) => localStorage.setItem(key, '{'), startKey)
    await tab.reload()
    await tab.getByText(/Start settings are damaged/).waitFor()
    await click('Customize Start')
    await click('Reset damaged settings')
    expect(await tab.evaluate((key) => localStorage.getItem(key), startKey)).toBe('{')
    await click('Confirm reset')
    await tab.getByRole('dialog').waitFor({ state: 'hidden' })
    expect(
      await tab.evaluate((key) => JSON.parse(localStorage.getItem(key)!).version, startKey)
    ).toBe(1)
    await tab.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Denied', 'SecurityError')
        }
      })
    )
    await tab.reload()
    await tab
      .getByText(/Storage is restricted/)
      .first()
      .waitFor()
    await tab.keyboard.press('Control+k')
    await tab.getByRole('searchbox', { name: 'Search or enter a command' }).waitFor()
    console.log('Verified publication replacement, recovery, storage denial and keyboard search.')
  } finally {
    await isolated.close()
  }
}
// Only explicit, fixed-name counts can leave the browser. The trend stub forces
// an expired evidence cursor, then supplies one example per credited site.
async function checkConsent() {
  const tab = await ctx.newPage()
  const events: string[] = []
  tab.on('request', (request) => {
    if (
      new URL(request.url()).pathname === '/api/metrics' &&
      request.postData()?.includes('start_')
    )
      events.push(request.postData()!)
  })
  const open = (name: string) => button(name, tab).click()
  await tab.goto('/start')
  await button('Hide personal items', tab).waitFor()
  await tab.evaluate(() => {
    localStorage.setItem('csbuddy-discovery-counts', '1')
    localStorage.removeItem('csbuddy-start-v1')
  })
  let fresh = false
  await tab.route('**/discovery/trends.json*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('topic') && !fresh) {
      fresh = true
      return route.fulfill({ status: 409 })
    }
    const sources = ['one.test', 'two.test', 'three.test']
    const selected = params.get('topic')
    const now = Date.now()
    return route.fulfill({
      json: {
        version: fresh ? 'new' : 'old',
        window: params.get('window'),
        selected,
        asOf: now,
        validUntil: now + 120000,
        updated: new Date(now).toISOString(),
        topics: [{ name: 'PostgreSQL', count: 3, change: 0 }],
        rows: selected
          ? sources.map((name, i) => ({
              title: 'PostgreSQL sample ' + i,
              url: 'https://' + name + '/article',
              source: { name, url: 'https://' + name, topic: 'Databases' }
            }))
          : [],
        next: null
      }
    })
  })
  await tab.reload()
  await button('Hide personal items', tab).waitFor()
  await tab.keyboard.press('Control+k')
  const panel = tab.getByRole('dialog', { name: 'Search & commands' })
  await panel.waitFor()
  await tab.keyboard.press('Escape')
  await panel.waitFor({ state: 'hidden' })
  await open('Queue')
  await open('For you')
  await tab
    .locator('[data-widget=discovery]')
    .getByRole('button', { name: /^Save / })
    .first()
    .click()
  await tab.locator('[data-widget=topic]').scrollIntoViewIfNeeded()
  await open('Explore topic')
  await tab.locator('[data-widget=trends]').scrollIntoViewIfNeeded()
  const trend = tab.getByRole('button', { name: /PostgreSQL.*3 sites/ })
  await trend.click()
  await tab.getByText(/Coverage changed/).waitFor()
  await trend.click()
  await tab.getByText('PostgreSQL sample 2').waitFor()
  expect(await tab.locator('[data-widget=trends] [data-command-target]').count()).toBe(3)
  await open('7d')
  await tab
    .locator('[data-widget=trends] [data-command-target]')
    .first()
    .waitFor({ state: 'detached' })
  await open('Customize Start')
  await open('Reader')
  await open('Apply layout')
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
  await tab.getByText('Use this page as your homepage').click()
  await open('Copy start URL')
  await tab.getByText('Copied', { exact: true }).waitFor()
  await tab
    .locator('nav[aria-label="Quick links"] a')
    .first()
    .evaluate((a) => {
      a.addEventListener('click', (e) => e.preventDefault(), { once: true })
    })
  await tab.locator('nav[aria-label="Quick links"] a').first().click()
  const done = tab.waitForRequest((r) => !!r.postData()?.includes('start_tool_opened'))
  await tab.goto('/tools/json')
  await done
  const names = events.map((raw) => {
    const event = JSON.parse(raw)
    expect(Object.keys(event).sort()).toEqual(['event', 'eventId', 'v'])
    return event.event
  })
  expect(names.sort()).toEqual(
    [
      'start_used',
      'start_search_opened',
      'start_quick_link_opened',
      'start_queue_opened',
      'start_topic_opened',
      'start_trending_opened',
      'start_resource_saved',
      'start_widget_customized',
      'start_tool_opened',
      'start_homepage_url_copied'
    ].sort()
  )
  await tab.close()
  console.log(
    'Verified single opt-in deliveries, field allowlists, trend rollover and example counts.'
  )
}
try {
  const trends = await ctx.request.get('/discovery/trends.json')
  expect(trends.status()).toBe(200)
  expect((await trends.json()).topics).toHaveLength(0)
  expect((await ctx.request.get('/discovery/trends.json?window=bad')).status()).toBe(400)
  expect((await ctx.request.get('/discovery/trends.json?cursor=1')).status()).toBe(400)
  await start()
  await shot('balanced')
  const source = await widget('reading')
    .locator('li')
    .filter({ hasText: 'Offline test article 0' })
    .locator('img.brand')
    .getAttribute('src')
  expect(source).toStartWith('/site-icon/')
  await widget('publishers').scrollIntoViewIfNeeded()
  const logo = widget('publishers').locator('button[aria-expanded] img.brand').first()
  await logo.waitFor()
  expect(await logo.getAttribute('src')).toBe(source)
  await widget('discovery').locator('.brand').first().waitFor()
  await page.evaluate(() => window.scrollTo(0, 0))
  const size = () =>
    page.evaluate(() => {
      const start = document.querySelector('.start-shell')!.getBoundingClientRect()
      const footer = document.querySelector('.footer-inner')!.getBoundingClientRect()
      return start.width === footer.width && start.x === footer.x
    })
  expect(await size()).toBeTrue()
  const sky = page.locator('.start-horizon')
  const skyMotion = () =>
    sky.evaluate((el) => el.getAnimations({ subtree: true }).map((a) => a.playState))
  expect(await skyMotion()).toHaveLength(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await button('Pause sky animation').click()
  await button('Play sky animation').waitFor()
  expect([...new Set(await skyMotion())]).toEqual(['paused'])
  await button('Play sky animation').click()
  await button('Pause sky animation').waitFor()
  expect([...new Set(await skyMotion())]).toEqual(['running'])
  const bounds = await sky.boundingBox()
  expect(bounds).not.toBeNull()
  await button('Focus mode').click()
  expect(await widget('reading').isVisible()).toBeFalse()
  expect(await widget('links').isVisible()).toBeTrue()
  expect(await sky.boundingBox()).toEqual(bounds)
  await page.keyboard.press('Control+k')
  await page.getByRole('dialog', { name: 'Search & commands' }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await button('Exit focus mode').waitFor()
  await page.keyboard.press('Escape')
  await widget('reading').waitFor()
  expect(await sky.boundingBox()).toEqual(bounds)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button('Pause sky animation').waitFor({ state: 'hidden' })
  expect(await skyMotion()).toHaveLength(0)
  expect(await button('Change scene').count()).toBe(0)
  const background = (name: string) => dialog.getByRole('radio', { name, exact: true })
  await customize()
  await background('Plain').check()
  await close()
  expect(await page.locator('main').getAttribute('data-scene')).toBe('Glow')
  for (const scene of ['Dusk', 'Plain', 'Glow']) {
    await customize()
    await background(scene).check()
    await button('Apply layout').click()
    await dialog.waitFor({ state: 'hidden' })
    expect((await settings()).layout.background).toBe(scene)
    if (scene === 'Dusk') await page.reload()
    await page.locator('main[data-scene="' + scene + '"]').waitFor()
  }
  await button('Edit quick links').click()
  await dialog.getByLabel('Name', { exact: true }).fill(marker)
  await dialog.getByLabel('URL', { exact: true }).fill('https://' + marker + '.test/')
  await button('Add shortcut').click()
  await dialog.getByText('Quick links updated.').waitFor()
  await button('Move ' + marker + ' up').click()
  expect((await settings()).links[4].name).toBe(marker)
  await close()
  await page.getByRole('link', { name: marker, exact: true }).waitFor()
  const peer = await ctx.newPage()
  await peer.goto('/start')
  await peer.getByRole('link', { name: marker, exact: true }).waitFor()
  await button('Hide personal items').click()
  await button('Show personal items', peer).waitFor()
  expect(await peer.getByText(marker).count()).toBe(0)
  expect(await page.getByText(marker).count()).toBe(0)
  expect(await widget('activity').count()).toBe(0)
  await page.keyboard.press('Control+k')
  const hiddenPanel = page.getByRole('dialog', { name: 'Search & commands' })
  await hiddenPanel.waitFor()
  expect(await hiddenPanel.getByRole('button', { name: 'Library', exact: true }).count()).toBe(0)
  await hiddenPanel.getByRole('searchbox').fill('is:saved')
  await hiddenPanel.getByRole('searchbox').press('Enter')
  await hiddenPanel.getByText(/Show personal items to search/).waitFor()
  await page.keyboard.press('Escape')
  await button('Show personal items', peer).click()
  await button('Hide personal items').waitFor()
  await peer.close()
  expect(requests.some((r) => r.toLowerCase().includes(marker.toLowerCase()))).toBe(false)
  await button('Choose interests').click()
  await page
    .getByRole('region', { name: 'Choose interests' })
    .getByRole('button', { name: 'Databases', exact: true })
    .click()
  await button('Apply interests').click()
  expect((await settings()).interests).toEqual(['Databases'])
  await customize()
  await button('Minimal').click()
  await button('Apply layout').click()
  expect(await page.locator('[data-widget]').count()).toBe(1)
  await page.reload()
  await button('Hide personal items').waitFor()
  expect(await page.locator('[data-widget]').count()).toBe(1)
  await customize()
  await button('Balanced').click()
  await button('Move Reading today up').press('Enter')
  await dialog.getByText('Reading today moved to position 2').waitFor()
  for (const checkbox of await dialog.locator('li input[type=checkbox]').all())
    await checkbox.check()
  await button('Activity').click()
  await dialog.getByLabel('Collect local reading insights').check()
  await dialog.getByLabel('Remember recent links and topics').check()
  await dialog.getByLabel('Remember submitted searches').check()
  await button('Layout').click()
  await button('Apply layout').click()
  await widget('recent').scrollIntoViewIfNeeded()
  await widget('recent')
    .getByRole('button', { name: /^Save / })
    .first()
    .click()
  await widget('recent')
    .getByRole('button', { name: /^Unsave / })
    .first()
    .waitFor()
  await page.reload()
  await button('Hide personal items').waitFor()
  await widget('recent').scrollIntoViewIfNeeded()
  await widget('recent')
    .getByRole('button', { name: /^Unsave / })
    .first()
    .waitFor()
  expect(await page.locator('[data-widget]').count()).toBe(widgetIds.length)
  await widget('topic').scrollIntoViewIfNeeded()
  await button('Explore topic').click()
  await button('Save topic').click()
  await button('Unsave topic').waitFor()
  await button('Explore all topics').click()
  await page.getByLabel('Filter topics').fill('Virtual memory')
  await button('Virtual memory').click()
  await widget('topic').getByRole('heading', { name: 'Virtual memory' }).waitFor()
  await button('Process B').click()
  await widget('topic').getByText(/86028/).waitFor()
  await button('Explore all topics').click()
  await button('Consistent hashing').click()
  await button('Add node 25').click()
  await widget('topic')
    .getByText(/Key 19 → node 25/)
    .waitFor()
  await button('Explore all topics').click()
  await button('Database indexing').click()
  await page.getByRole('slider', { name: 'Order number' }).press('End')
  await widget('topic')
    .getByText(/directs 99 to leaf 3/)
    .waitFor()
  await widget('challenge').scrollIntoViewIfNeeded()
  await button('Skip challenge').click()
  await widget('challenge').getByText('Skipped', { exact: true }).waitFor()
  await button('Mark as solved').click()
  expect((await settings()).progress.challenges[0].result).toBe('solved')
  await widget('challenge').getByRole('button', { name: 'Undo', exact: true }).click()
  expect((await settings()).progress.challenges).toEqual([])
  const choices = widget('quiz').getByRole('radio')
  await choices.first().check()
  await button('Submit answer').click()
  await button('Retry quiz').click()
  await choices.last().check()
  await button('Submit answer').click()
  expect((await settings()).progress.quizzes[0].answer).toBe(0)
  await widget('research').scrollIntoViewIfNeeded()
  await button('Save paper').click()
  await button('Unsave paper').waitFor()
  await widget('insights').scrollIntoViewIfNeeded()
  await widget('insights')
    .getByText(/1 saved/)
    .waitFor()
  await shot('all')
  await button('Continue').click()
  await widget('reading').getByText('virtual memory', { exact: true }).waitFor()
  await button('For you').click()
  const firstLink = widget('reading').locator('[data-command-target] a').first()
  await firstLink.evaluate((a) =>
    a.addEventListener('click', (e) => e.preventDefault(), { once: true })
  )
  const title = (await firstLink.locator('span > span').first().textContent())!
  const marked = () =>
    page.evaluate(
      () => (JSON.parse(localStorage.getItem('cs-resources-rss') ?? '{}').state?.read ?? []).length
    )
  const before = await marked()
  await firstLink.click()
  await button('Continue').click()
  await widget('reading').getByText(title, { exact: true }).first().waitFor()
  expect(await marked()).toBe(before)
  await button('For you').click()
  await widget('reading')
    .getByRole('button', { name: /^Mark as read/ })
    .first()
    .click()
  expect(await marked()).toBe(before + 1)
  await widget('publishers').scrollIntoViewIfNeeded()
  await widget('publishers')
    .getByRole('button', { name: /^Follow / })
    .first()
    .click()
  await widget('publishers')
    .getByRole('button', { name: /^Unfollow / })
    .first()
    .waitFor()
  await widget('publishers')
    .getByRole('button', { name: /^Unfollow / })
    .first()
    .click()
  await widget('publishers')
    .getByRole('button', { name: /^Follow / })
    .first()
    .waitFor()
  await page.keyboard.press('Control+k')
  await page.getByRole('searchbox', { name: 'Search or enter a command' }).fill('>json')
  await page.getByRole('link', { name: 'Tool · JSON formatter', exact: true }).waitFor()
  await close()
  console.log(
    'Verified preferences, privacy, cross-tab updates, sorting, saving, learning and local activity.'
  )
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await shot('width-' + width)
    expect(await size()).toBeTrue()
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await customize()
  await shot('customize')
  await button('Transfer').click()
  const file = dialog.getByLabel('Choose Start file')
  await file.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}')
  })
  await dialog.getByText(/file is invalid/).waitFor()
  const prior = await settings()
  await file.setInputFiles({
    name: 'start.json',
    mimeType: 'application/json',
    buffer: Buffer.from(exportStart(defaults, ['layout']))
  })
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) {
        Storage.prototype.setItem = set
        throw new DOMException('No storage', 'QuotaExceededError')
      }
      set.call(this, name, value)
    }
  }, startKey)
  await button('Apply import').click()
  await dialog.getByText(/Could not save the import/).waitFor()
  expect(await settings()).toEqual(prior)
  await file.setInputFiles({
    name: 'start-retry.json',
    mimeType: 'application/json',
    buffer: Buffer.from(exportStart(defaults, ['layout']))
  })
  await button('Apply import').click()
  await dialog.getByText('Start settings imported.').waitFor()
  expect((await settings()).links).toEqual(prior.links)
  expect((await settings()).layout).toEqual(defaults.layout)
  await close()
  await page.goto('/tools')
  await page.getByRole('heading', { name: 'Developer toolbox', exact: true }).waitFor()
  const hero = page.locator('main header')
  const suggest = hero.getByRole('link', { name: /^Suggest a tool/ })
  expect(await suggest.getAttribute('href')).toBe(reportLinks.tool)
  expect(await suggest.getAttribute('target')).toBe('_blank')
  expect(await suggest.getAttribute('rel')).toContain('noreferrer')
  const categories = page.locator('main aside')
  const results = page.locator('main section')
  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await suggest.isVisible()).toBeTrue()
    expect((await suggest.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    const card = (await hero.boundingBox())!
    const sidebar = (await categories.boundingBox())!
    const grid = (await results.boundingBox())!
    expect(card.x).toBe(grid.x)
    expect(card.width).toBe(grid.width)
    if (width === 1360) {
      const motion = () =>
        hero.evaluate((el) => el.getAnimations({ subtree: true }).map((a) => a.playState))
      expect(await motion()).toEqual([])
      expect(await button('Pause keyboard animation').isVisible()).toBeFalse()
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await button('Pause keyboard animation').click()
      expect(new Set(await motion())).toEqual(new Set(['paused']))
      await button('Resume keyboard animation').click()
      expect(new Set(await motion())).toEqual(new Set(['running']))
      await page.emulateMedia({ reducedMotion: 'reduce' })
      expect(sidebar.x + sidebar.width).toBeLessThan(card.x)
      expect((await categories.locator('h2').boundingBox())!.y).toBe(card.y)
    } else {
      expect(sidebar.y).toBeGreaterThan(card.y + card.height)
      expect(grid.y).toBeGreaterThan(sidebar.y + sidebar.height)
    }
  }
  const filter = page.getByRole('searchbox', { name: 'Search tools' })
  expect(await page.locator('[data-tool]').count()).toBe(tools.length)
  await page.keyboard.press('/')
  expect(await filter.evaluate((e) => e === document.activeElement)).toBe(true)
  await page.getByRole('button', { name: /^WebAssembly/ }).click()
  await page.locator('[data-tool="jq"]').waitFor()
  expect(await page.locator('[data-tool="json"]').count()).toBe(0)
  await filter.fill('brotli')
  expect(await page.locator('[data-tool="brotli"]').count()).toBe(1)
  await filter.fill('')
  await page.getByRole('button', { name: /^All tools/ }).click()
  await filter.fill('qr')
  await page.locator('[data-tool=qr]').waitFor()
  await button('List view').click()
  await page.getByRole('button', { name: /^Data\s*\d/ }).click()
  await filter.fill('no-such-result-at-all')
  const emptySuggestion = results.getByRole('link', { name: /^Suggest a tool/ })
  expect(await emptySuggestion.getAttribute('href')).toBe(reportLinks.tool + '&category=Data')
  expect(await suggest.getAttribute('href')).toBe(reportLinks.tool + '&category=Data')
  await button('Show all tools').click()
  await button('Card view').click()
  await button('Pin Text diff').click()
  await button('Unpin Text diff').waitFor()
  await page.getByRole('button', { name: /^Pinned/ }).click()
  await page.locator('[data-tool=diff]').waitFor()
  const usage: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/metrics' && r.postData()?.includes('tool_used'))
      usage.push(r.postData()!)
  })
  const checked = new Map<string, number>()
  for (const [id, name, , category] of tools) {
    await page.goto('/tools/' + id)
    await page.getByRole('heading', { name, exact: true }).waitFor()
    await page.locator('[data-editor="' + id + '"]').waitFor({ state: 'attached' })
    await button('Use example').click()
    const selector = id === 'favicon-pack' ? 'input[name=application]' : 'textarea'
    const example = page.locator(selector).first().filter({ visible: true })
    await example.waitFor()
    await page.waitForFunction(
      (s) => document.querySelector<HTMLInputElement | HTMLTextAreaElement>(s)!.value.length > 0,
      selector
    )
    await button(config[id].button).click()
    await page.locator('[data-output]').waitFor({ timeout: config[id].engine ? 30000 : 8000 })
    expect((await page.locator('[data-output]').textContent())?.length).toBeGreaterThan(0)
    if (id === 'mermaid') {
      const diagram = page.getByAltText('Rendered Mermaid diagram')
      await diagram.evaluate((img) => (img as HTMLImageElement).decode())
      expect(await page.getByLabel('SVG source', { exact: true }).inputValue()).toContain('Cached')
      await button('Save engine offline').click()
      await button('Remove offline engine').waitFor()
    }
    if (id === 'mermaid-iframe' || id === 'mermaid-presentation') {
      const original = await page.locator('textarea').first().inputValue()
      await button(
        id === 'mermaid-iframe' ? 'Open in presentation mode' : 'Start presentation'
      ).click()
      const stage = page.getByRole('dialog', { name: 'Mermaid presentation' })
      await stage.waitFor()
      await stage.getByRole('button', { name: 'Zoom in' }).click()
      expect(await stage.getByRole('button', { name: 'Fit diagram' }).textContent()).toContain(
        '125%'
      )
      await page.keyboard.press('Escape')
      await stage.waitFor({ state: 'hidden' })
      expect(await page.locator('textarea').first().inputValue()).toBe(original)
    }
    if (id === 'mermaid-iframe') {
      const frame = page.locator('iframe[title="Local Mermaid preview"]')
      expect(await frame.getAttribute('sandbox')).toBe('')
      await frame
        .contentFrame()
        .locator('img')
        .evaluate((img) => (img as HTMLImageElement).decode())
      const snippet = page.getByLabel('Embed HTML', { exact: true })
      expect(await snippet.inputValue()).toContain('srcdoc=')
      expect(await snippet.inputValue()).toContain('popovertarget=')
      const toggle = page.getByLabel('Include presentation button in exported HTML')
      await toggle.uncheck()
      expect(await snippet.inputValue()).toStartWith('<iframe ')
      await toggle.check()
      await button('Mermaid Viewer').click()
      expect(await snippet.inputValue()).toContain('https://mermaid.sametcc.me/iframe?diagram=')
      expect(await snippet.inputValue()).toContain(
        'https://mermaid.sametcc.me/presentation?diagram='
      )
      expect(requests.some((s) => s.includes('mermaid.sametcc.me'))).toBe(false)
    }
    if (id === 'jq') {
      await page.locator('main a[href="/notices"][target="_blank"]').waitFor()
      expect(JSON.parse((await page.locator('[data-output]').textContent())!)).toEqual([
        'Ada',
        'Deniz'
      ])
      await button('Save engine offline').click()
      await button('Remove offline engine').waitFor()
    }
    if (id === 'pdf-merge') {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('a[download="pdf-merge.pdf"]').click()
      ])
      const bytes = new Uint8Array(await Bun.file(await download.path()).arrayBuffer())
      expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
      await page.locator('input[type=file]').setInputFiles(
        ['a.pdf', 'b.pdf'].map((name) => ({
          name,
          mimeType: 'application/pdf',
          buffer: Buffer.from(bytes)
        }))
      )
      await button(config[id].button).click()
      await page.locator('[data-output]').filter({ hasText: '8 pages' }).waitFor()
    }
    if (id === 'favicon-pack') {
      const [zip] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('a[download="favicon-package.zip"]').click()
      ])
      const data = unzipSync(new Uint8Array(await Bun.file(await zip.path()).arrayBuffer()))
      const ico = new DataView(data['favicon.ico'].buffer, data['favicon.ico'].byteOffset)
      expect(ico.getUint16(4, true)).toBe(3)
      for (const [i, n] of [16, 32, 48].entries()) {
        const start = ico.getUint32(18 + i * 16, true)
        expect(ico.getUint32(start + 16)).toBe(n)
        expect(ico.getUint32(start + 20)).toBe(n)
      }
      const manifest = JSON.parse(new TextDecoder().decode(data['site.webmanifest']))
      expect(manifest.icons.length).toBe(4)
      for (const icon of manifest.icons) expect(data[icon.src].length).toBeGreaterThan(0)
      expect(data['apple-touch-icon.png']).toBeDefined()
      expect(await page.locator('[data-output] a[download]').count()).toBe(
        Object.keys(data).length + 1
      )
      await button('None').click()
      expect(await button('Generate ZIP').isDisabled()).toBe(true)
      expect(await page.locator('[data-output]').count()).toBe(0)
      await button('Lagoon Bolt design').click()
      await page.getByRole('checkbox', { name: 'favicon.svg', exact: true }).check()
      await page.getByRole('checkbox', { name: 'head.html', exact: true }).check()
      await page.getByLabel('Extra PNG sizes').fill('72, 144, 72')
      await page.getByText('Paths, theme and manifest settings').click()
      await page.getByLabel('Icon folder').fill('/project/assets')
      await button('Generate ZIP').click()
      const [custom] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('a[download="favicon-package.zip"]').click()
      ])
      const selection = unzipSync(new Uint8Array(await Bun.file(await custom.path()).arrayBuffer()))
      expect(Object.keys(selection).sort()).toEqual([
        'favicon-144x144.png',
        'favicon-72x72.png',
        'favicon.svg',
        'head.html'
      ])
      for (const n of [72, 144]) {
        const file = selection['favicon-' + n + 'x' + n + '.png']
        const header = new DataView(file.buffer, file.byteOffset)
        expect(header.getUint32(16)).toBe(n)
        expect(header.getUint32(20)).toBe(n)
      }
      expect(new TextDecoder().decode(selection['favicon.svg'])).toContain('<path')
      const tags = new TextDecoder().decode(selection['head.html'])
      expect(tags).toContain('href="/project/assets/favicon.svg"')
      expect(tags).not.toContain('site.webmanifest')
      expect(tags).not.toContain('favicon.ico')
      await button('Save engine offline').click()
      await button('Remove offline engine').waitFor()
    }
    if (id === 'query-export') {
      await example.fill('SELECT i::INTEGER AS n FROM range(101) t(i) ORDER BY i')
      await page.locator('select').selectOption('JSON')
      await button('Run').click()
      const [fullResult] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('a[download="result.json"]').click({ timeout: 30000 })
      ])
      const rows = await Bun.file(await fullResult.path()).json()
      expect(rows.length).toBe(101)
      expect(rows.at(-1).n).toBe(100)
      const displayed = ((await page.locator('[data-output]').textContent()) ?? '')
        .trim()
        .split('\n')
      expect(displayed.length).toBe(101)
      expect(displayed.at(-1)).toBe('99')
      const files = page.locator('input[type=file]')
      await files.setInputFiles({
        name: 'input.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('id,name\n1,Ada\n2,Lin')
      })
      await page.locator('textarea').first().fill('SELECT * FROM t1')
      await page.locator('select').selectOption('Parquet')
      await button('Run').click()
      const [parquet] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('a[download="result.parquet"]').click({ timeout: 30000 })
      ])
      const buffer = Buffer.from(await Bun.file(await parquet.path()).arrayBuffer())
      expect(buffer.subarray(0, 4).toString()).toBe('PAR1')
      await files.setInputFiles({
        name: 'test.parquet',
        mimeType: 'application/octet-stream',
        buffer
      })
      await page.locator('select').selectOption('JSON')
      await button('Run').click()
      await page.locator('[data-output]').filter({ hasText: 'Lin' }).waitFor({ timeout: 30000 })
    }
    if (id === 'syntax-tree') {
      await page.locator('[data-output] button').filter({ hasText: 'identifier' }).first().click()
      expect(
        await page
          .locator('textarea')
          .first()
          .evaluate((e) =>
            e instanceof HTMLTextAreaElement ? e.value.slice(e.selectionStart, e.selectionEnd) : ''
          )
      ).toBe('square')
      await button('Save engine offline').click()
      await button('Remove offline engine').waitFor()
    }
    if (id === 'qr')
      expect(await page.locator('img[alt="Generated QR code"]').getAttribute('src')).toStartWith(
        'data:image/gif;base64,'
      )
    if (id === 'base32') {
      await button('Move output to input').click()
      await page.keyboard.press('Control+Enter')
      await page.locator('[data-output]').waitFor()
      expect(await page.locator('[data-output]').textContent()).toBe(config.base32.example)
    }
    if (id === 'jwt')
      expect(await page.locator('[data-output]').textContent()).toContain('Signature unverified')
    if (id === 'color')
      expect(await page.locator('[data-output]').textContent()).toContain('#64e0b9')
    if (id === 'regex') {
      await page.locator('textarea').first().fill('[')
      await button('Test pattern').click()
      await page.getByRole('alert').waitFor()
      await page.locator('textarea').first().fill('(a+)+$')
      await page
        .locator('textarea')
        .last()
        .fill('a'.repeat(200) + '!')
      await button('Test pattern').click()
      await button('Stop').click()
      await page.getByText('Stopped.', { exact: true }).waitFor()
    }
    if (id === 'json-repair') {
      const original = await example.inputValue()
      await page.getByRole('checkbox', { name: 'Include repair 2', exact: true }).uncheck()
      await button('Apply selected repairs').click()
      expect(await example.inputValue()).toBe(`{"name":'Ada',"tags":[1,2]}`)
      await button('Undo edit').click()
      expect(await example.inputValue()).toBe(original)
    }
    if (id === 'sqlite-foreign') {
      const relations = page.getByRole('region', { name: 'Foreign key relationships' })
      expect(await relations.textContent()).toContain('subjects')
      expect(await relations.textContent()).toContain('topic')
    }
    if (id === 'json') {
      await example.fill('{"k":123,"k":9007199254740993}')
      await button('k · 10').click()
      expect(
        await example.evaluate((e) =>
          e instanceof HTMLTextAreaElement ? e.value.slice(e.selectionStart, e.selectionEnd) : ''
        )
      ).toBe('"k":9007199254740993')
      await button('Run').click()
      await page.getByText('Compare & download modes', { exact: true }).click()
      await page.getByRole('checkbox', { name: 'Minify', exact: true }).check()
      await button('Compare selected modes').click()
      const [archive] = await Promise.all([
        page.waitForEvent('download'),
        button('Download ZIP (2)').click()
      ])
      const entries = unzipSync(new Uint8Array(await Bun.file(await archive.path()).arrayBuffer()))
      expect(Object.keys(entries)).toHaveLength(2)
      expect(new TextDecoder().decode(entries['json-minify.json'])).toBe(
        '{"k":123,"k":9007199254740993}'
      )
      await example.fill('{"id":1,}')
      await button('Remove trailing comma').focus()
      await page.keyboard.press('Enter')
      expect(await example.inputValue()).toBe('{"id":1}')
      await button('Undo edit').click()
      expect(await example.inputValue()).toBe('{"id":1,}')
      await page.locator('textarea').fill(JSON.stringify({ local: marker + 'privatePayload' }))
      await button('Run').click()
      await page
        .locator('[data-output]')
        .getByText(/privatePayload/)
        .or(page.locator('[data-output]').filter({ hasText: 'privatePayload' }))
        .first()
        .waitFor()
      expect(
        await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))
      ).not.toContain('privatePayload')
      expect(await page.getByRole('link', { name: /^Suggest a tool/ }).getAttribute('href')).toBe(
        reportLinks.tool +
          '&category=Data&related=' +
          encodeURIComponent('https://csbuddy.dev/tools/json')
      )
      const cards = page
        .getByRole('region', { name: 'Related tools' })
        .locator('a[href^="/tools/"]')
      const links = await cards.evaluateAll((els) =>
        els.map((el) => [el.getAttribute('href'), el.textContent])
      )
      expect(new Set(links.map(([href]) => href)).size).toBe(8)
      for (const [href, text] of links) {
        const other = tools.find(([key]) => href === '/tools/' + key)!
        expect(other[0]).not.toBe(id)
        expect(other[3]).toBe(category)
        expect(text).toContain(other[1])
        expect(text).toContain(other[2])
      }
      await shot('tools')
    }
    await button('Clear').click()
    expect(await example.inputValue()).toBe('')
    checked.set(category, (checked.get(category) ?? 0) + 1)
    if (tools.findIndex((t) => t[0] === id) % 50 === 0) console.log('Checked toolbox through ' + id)
    expect(await page.locator('[data-output]').count()).toBe(0)
  }
  console.log('Verified examples by category', Object.fromEntries(checked))
  // Includes repeated JSON runs and live Mermaid renders. A tool page contributes at most once.
  expect(
    usage.map((raw) => {
      const event = JSON.parse(raw)
      expect(Object.keys(event).sort()).toEqual(['event', 'eventId', 'tool', 'v'])
      expect(event.event).toBe('tool_used')
      return event.tool
    })
  ).toEqual(tools.map(([id]) => id))
  await page.evaluate(() => localStorage.setItem('csbuddy-tool-counts', '0'))
  await page.goto('/tools/json')
  await button('Use example').click()
  await button('Run').click()
  await page.locator('[data-output]').waitFor()
  await page.evaluate(() => localStorage.removeItem('csbuddy-tool-counts'))

  expect(
    requests.some((t) => t.includes('privatePayload') || t.includes('start_tool_opened'))
  ).toBe(false)
  console.log(
    'Verified ' +
      tools.length +
      ' tools, input isolation, cancellation, pinning, configuration import and viewport widths.'
  )
  await start()
  await customize()
  await button('Transfer').click()
  await button('Enable offline Start').click()
  await dialog.getByText('Ready for offline use.').waitFor({ timeout: 45000 })
  const cached = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((k) => k.startsWith('csbuddy-start-kit-'))
    const cache = await caches.open(names[0])
    return (await cache.keys()).map((r) => new URL(r.url).pathname)
  })
  expect(cached.length).toBe(workerIds.length + 2)
  expect(cached).not.toContain('/start-kit/offline.html')
  expect(cached.every((s) => s.startsWith('/start-kit/'))).toBe(true)
  await ctx.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'CSBuddy · Offline Start' }).waitFor()
  await button('JSON formatter').click()
  await button('Use example').click()
  await button('Run').click()
  await page.locator('[data-output]').waitFor()
  await shot('offline')
  await page.getByRole('searchbox', { name: 'Filter local tools' }).fill('csv')
  await button('CSV ↔ JSON').click()
  await button('Use example').click()
  await button('Run').click()
  await page.locator('[data-output]').waitFor()
  expect(JSON.parse((await page.locator('[data-output]').textContent())!)[0].name).toBe('Go')
  await page.getByRole('searchbox', { name: 'Filter local tools' }).fill('favicon')
  await button('Favicon generator').click()
  await button('Browser').click()
  await button('Generate ZIP').click()
  await page.locator('a[download="favicon.ico"]').waitFor()
  await button('Remove offline engine').click()
  await button('Save engine offline').waitFor()
  await page.getByRole('searchbox', { name: 'Filter local tools' }).fill('mermaid')
  await button('Mermaid presentation').click()
  await button('Use example').click()
  await button('Start presentation').click()
  await button('Exit presentation').click()
  await button('Mermaid iframe').click()
  await button('Use example').click()
  await button('Build iframe').click()
  await page.locator('[data-output]').waitFor({ timeout: 20000 })
  await button('Remove offline engine').click()
  await button('Save engine offline').waitFor()
  await page.getByRole('searchbox', { name: 'Filter local tools' }).fill('jq')
  await button('jq playground').click()
  await button('Use example').click()
  await button('Run jq').click()
  await page.locator('[data-output]').filter({ hasText: 'Deniz' }).waitFor()
  await button('Remove offline engine').click()
  await button('Save engine offline').waitFor()
  await page.getByRole('searchbox', { name: 'Filter local tools' }).fill('syntax tree')
  await button('Syntax tree explorer').click()
  await button('Use example').click()
  await button('Run').click()
  await page.locator('[data-output]').filter({ hasText: 'function_declaration' }).waitFor()
  await button('Remove offline engine').click()
  await button('Save engine offline').waitFor()

  await ctx.setOffline(false)
  await page.getByRole('link', { name: 'Reconnect to Start' }).click()
  await button('Hide personal items').waitFor()
  await customize()
  await button('Transfer').click()
  await button('Remove offline files').waitFor()
  // Exercise both a missing file and full cache eviction while the worker
  // is still controlling this tab. Both repairs must restore the whole kit.
  for (const partial of [true, false]) {
    await page.evaluate(async (partial) => {
      for (const key of await caches.keys()) {
        if (!key.startsWith('csbuddy-start-kit-')) continue
        if (partial)
          await (await caches.open(key)).delete('/start-kit/json.js', { ignoreSearch: true })
        else await caches.delete(key)
      }
    }, partial)
    await close()
    await customize()
    await button('Transfer').click()
    await button('Enable offline Start').click()
    await dialog
      .getByText(/Ready for offline use|Could not update offline files/)
      .waitFor({ timeout: 45000 })
    expect(await dialog.getByText('Ready for offline use.').count()).toBe(1)
    expect(
      await page.evaluate(
        async () => (await caches.match('/start-kit/json.js', { ignoreSearch: true }))?.ok
      )
    ).toBe(true)
  }
  await button('Remove offline files').click()
  await dialog.getByText(/Offline Start removed/).waitFor()
  expect(
    await page.evaluate(async () =>
      (await caches.keys()).some((k) => k.startsWith('csbuddy-start-kit-'))
    )
  ).toBe(false)
  expect((await settings()).links).toEqual(prior.links)
  console.log(
    'Verified offline install, publisher exclusions, cold navigation fallback, tools, reconnect and removal.'
  )
  expect(requests.some((t) => t.includes('/api/metrics') && t.includes('start_'))).toBe(false)
  expect(usage).toHaveLength(tools.length)
  await checkRecovery()
  await checkConsent()
  expect(errors).toEqual([])
} finally {
  if (Bun.env.START_SHOTS)
    await page.screenshot({ path: Bun.env.START_SHOTS + '/last.png' }).catch(() => {})
  await browser.close()
}
