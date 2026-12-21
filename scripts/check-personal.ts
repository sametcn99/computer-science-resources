import { chromium } from 'playwright'
import { expect } from 'bun:test'
import { reportLinks } from '../web/app/issue-links'
import { initial } from '../web/app/profile/local'
const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
const context = await browser.newContext({ baseURL, viewport: { width: 375, height: 812 } })
const page = await context.newPage()
page.setDefaultTimeout(8500)
const errors: string[] = []
const requests: string[] = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
context.on('request', (r) => requests.push(r.url() + (r.postData() ?? '')))
await context.route('**/*', (r) =>
  new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort()
)
const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
const prefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('csbuddy-profile-v1')!))
async function shot(name: string) {
  if (Bun.env.PROFILE_SHOTS)
    await page.screenshot({ path: Bun.env.PROFILE_SHOTS + '/' + name + '.png' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTrue()
}
const go = async (path: string) => {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
}
const profile = async (section: string) => {
  await go('/profile#' + section)
  await page.locator('.my-profile .shelf,.my-profile section').first().waitFor()
}
const select = async (name: string) => {
  await page.getByLabel('New collection name').fill(name)
  await button('Create and select collection').click()
}
const save = async () => {
  await button('Save changes').click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}
const post = {
  title: 'An essay about SQL',
  url: 'https://publisher.example/article',
  summary: 'Redistributable excerpt',
  published: new Date().toISOString(),
  source: { url: 'https://publisher.example/', name: 'Publisher', topic: 'Testing' },
  author: 'Tester',
  tags: ['Databases'],
  key: 'essay',
  language: 'English',
  domain: 'publisher.example'
}
try {
  await go('/resources?q=zzzzexampleunmatchedsearch')
  expect(await page.getByRole('link', { name: /Report a search/ }).getAttribute('href')).toBe(
    reportLinks.search
  )
  await go('/resources?q=SQL+practice+without+signup')
  const cards = page.locator('.results .card')
  await cards.filter({ hasText: 'Postgres Lab' }).first().waitFor()
  expect(await cards.filter({ hasText: 'SpeedQL' }).count()).toBeGreaterThan(0)
  // A closed source stack occupies the first slot instead of its hidden children.
  const firstResult = page
    .locator('.results > .card, .results > .source-stack > details:not([open]) > summary')
    .first()
  expect(await firstResult.isVisible()).toBeTrue()
  expect((await firstResult.boundingBox())!.y).toBeLessThan(540)
  expect(await cards.locator('mark').count()).toBeGreaterThan(0)
  await shot('intent')
  await button('More filters').click()
  await page.getByRole('combobox', { name: 'Setup', exact: true }).selectOption('Browser')
  await button('Remove Browser filter').waitFor()
  await page.reload()
  await button('Remove Browser filter').waitFor()
  await button('Remove Browser filter').click()
  await cards.filter({ hasText: 'SpeedQL' }).first().waitFor()
  await page.keyboard.press('Alt+ArrowDown')
  expect(await firstResult.evaluate((node) => node.contains(document.activeElement))).toBeTrue()
  if (await firstResult.evaluate((node) => node.matches('summary'))) {
    await page.keyboard.press('Alt+ArrowDown')
    expect(await page.locator('.results details:not([open]) .card:focus-within').count()).toBe(0)
    await page.keyboard.press('Alt+ArrowUp')
    expect(await firstResult.evaluate((node) => node === document.activeElement)).toBeTrue()
    await page.keyboard.press('Enter')
  }
  await page.locator('.results .card:focus-within').first().waitFor()
  expect(await page.locator('.results .card:focus-within').count()).toBe(1)
  await page.keyboard.press('Alt+o')
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await button('Organize Postgres Lab').click()
  await select('Database')
  await select('Workshop')
  await page.getByLabel('Private note').fill('Keep this note private 🐬')
  await button('Add to comparison').click()
  await shot('organize')
  await save()
  expect((await prefs()).collections.map((c: { urls: string[] }) => c.urls.length)).toEqual([1, 1])
  await button('Organize SpeedQL').click()
  await page.getByLabel('Database', { exact: true }).check()
  await button('Add to comparison').click()
  await save()
  await cards.filter({ hasText: 'SpeedQL' }).first().locator('h2 a').click()
  await button('In comparison').waitFor()
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('csbuddy-profile-v1')!).recent.length === 1
  )
  await page.getByText('Learning details and access').click()
  await page.getByText('No account', { exact: true }).first().waitFor()
  await shot('detail')
  await profile('compare')
  expect(await page.locator('table thead a').count()).toBe(2)
  await shot('compare')
  await profile('collections')
  expect(requests.some((u) => u.includes('/profile/library.json'))).toBeFalse()
  await button('Organize items').click()
  await button('Move SpeedQL up').click()
  expect((await prefs()).collections[0].urls[0]).toContain('speedql')
  await page.getByLabel('Select SpeedQL', { exact: true }).check()
  await page.getByLabel('Destination collection').selectOption('Workshop')
  await button('Move (1)').click()
  expect((await prefs()).collections.map((c: { urls: string[] }) => c.urls.length)).toEqual([1, 2])
  const downloading = page.waitForEvent('download')
  await button('Download collection Markdown').click()
  const md = await Bun.file(await (await downloading).path()).text()
  expect(md).toContain('Postgres Lab')
  expect(md).not.toContain('private')
  await shot('organized')
  await button('Add resources').click()
  await page.getByLabel('Technology or resource').fill('SQLBolt')
  await button('Add SQLBolt to collection').waitFor()
  expect(requests.some((u) => u.includes('/profile/library.json'))).toBeTrue()
  await profile('links')
  expect(page.url()).toEndWith('/profile#links')
  expect((await prefs()).custom).toHaveLength(0)
  const linkAddress = page.getByRole('textbox', { name: 'Link address' })
  const linkTitle = page.getByRole('textbox', { name: 'Link title' })
  expect(await linkAddress.inputValue()).toBe('')
  expect(await linkTitle.inputValue()).toBe('')
  await linkAddress.fill('https://secret.example/learn')
  await linkTitle.fill('Personal link')
  expect((await prefs()).custom).toHaveLength(0)
  await page.getByLabel('Save in collection').selectOption('Database')
  await button('Save personal link').click()
  await page.getByText('Personal link', { exact: true }).waitFor()
  await shot('links')
  await profile('notes')
  await page.getByText('Keep this note private 🐬').waitFor()
  await profile('recent')
  await button('Pause history').click()
  await go('/resource/sqlbolt.com')
  expect((await prefs()).recent).toHaveLength(1)
  await profile('recent')
  await button('Clear history').click()
  expect((await prefs()).recent).toEqual([])
  const previous = await prefs()
  await page.evaluate((p) => localStorage.setItem('csbuddy-profile-v1', JSON.stringify(p)), {
    ...initial,
    ...previous,
    bylines: [post.author + ' · ' + post.source.url]
  })
  await page.route('**/profile/posts.json*', (route) =>
    route.fulfill({
      json: {
        version: 'snapshot',
        updated: post.published,
        next: route.request().url().includes('after=144')
          ? null
          : route.request().url().includes('after=72')
            ? 144
            : 72,
        rows: route.request().url().includes('after=72') ? [post] : []
      }
    })
  )
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('link', { name: /Following 1/ }).waitFor()
  await page.getByRole('link', { name: /Following 1/ }).click()
  await page.getByText('Tester', { exact: true }).waitFor()
  expect(await page.getByText('Find publishers').count()).toBe(0)
  await button('Latest posts').click()
  await page.getByText(post.summary, { exact: true }).waitFor()
  expect(requests.filter((u) => u.includes('/profile/posts.json'))).toHaveLength(2)
  await button('Save ' + post.title).click()
  await button('Load earlier posts').click()
  await page.getByText('Showing a recent window', { exact: false }).waitFor({ state: 'detached' })
  await button('Mark all as read (1)').click()
  await button('Mark as unread ' + post.title).click()
  await button('Unread only').click()
  await shot('following')
  await profile('posts')
  await page.getByLabel('Saved publisher').selectOption(post.source.url)
  await page.getByLabel('Published within').selectOption('1')
  await button('Organize ' + post.title).click()
  await page.getByLabel('Workshop', { exact: true }).check()
  await page.getByLabel('Database', { exact: true }).check()
  await save()
  expect((await prefs()).items[post.url].kind).toBe('post')
  await button('Mark all as read (1)').click()
  await button('Unread only').click()
  await page.getByText('No saved posts match these filters.').waitFor()
  await profile('activity')
  await shot('activity')
  await profile('collections')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await button('Share collection').click()
  await page.getByText(/1 personal or unavailable links excluded/).waitFor()
  await button('Copy collection link').click()
  await page.getByText('Collection link copied').first().waitFor()
  const share = await page.evaluate(() => navigator.clipboard.readText())
  expect(share).toContain('post=')
  expect(share).toContain('item=')
  expect(share).not.toContain('secret.example')
  expect(share).not.toContain('private')
  await go(share)
  await page.getByRole('heading', { name: 'Shared collection' }).waitFor()
  await page.getByLabel('Collection name').fill('Imported mixed')
  await button('Save shared collection').click()
  await page.getByRole('heading', { name: 'Imported mixed' }).waitFor()
  expect((await prefs()).collections.at(-1).urls).toEqual([
    'https://learn-sql.pranitdaphale.com/',
    post.url
  ])

  // The same post can be followed through two paths. It should only appear once.
  await page.route('**/profile/index.json', (route) =>
    route.fulfill({
      json: [
        {
          ...post.source,
          latest: post.published,
          success: Date.now(),
          failures: 1
        }
      ]
    })
  )
  await page.evaluate((source) => {
    const key = 'csbuddy-profile-v1'
    const prefs = JSON.parse(localStorage.getItem(key)!)
    localStorage.setItem(key, JSON.stringify({ ...prefs, follows: [source] }))
  }, post.source.url)
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('link', { name: /Following 2/ }).click()
  await page.getByText(/Refresh failed .*Retry pending/).waitFor()
  await page.getByLabel('Sort followed publishers').selectOption('newest')
  await button('Snooze Publisher for 7 days').click()
  expect((await prefs()).snoozed[post.source.url]).toBeGreaterThan(Date.now())
  await button('Latest posts').click()
  await page.getByText(/No matches in this window/).waitFor()
  expect(await page.getByText(post.summary).count()).toBe(0)
  await button('Publishers').click()
  await button('Resume Publisher').click()
  // Hold the fresh window open to catch stale rows even on fast machines.
  const fresh = Promise.withResolvers<void>()
  await page.route(
    '**/profile/posts.json',
    async (route) => {
      await fresh.promise
      await route.fallback()
    },
    { times: 1 }
  )
  await button('Latest posts').click()
  try {
    await page.getByText('Loading posts…', { exact: true }).waitFor()
    expect(await page.getByText(post.summary).count()).toBe(0)
  } finally {
    fresh.resolve()
  }
  await page.getByText(post.summary).waitFor()
  expect(await page.getByText(post.summary).count()).toBe(1)
  await profile('settings')
  expect(await page.getByRole('link', { name: /Report a profile/ }).getAttribute('href')).toBe(
    reportLinks.profile
  )
  await page.getByText(/Open \/profile offline/).waitFor()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Saved library' }).waitFor()
  await page.getByText(post.summary).waitFor()
  await page.getByText('Keep this note private 🐬').waitFor()
  await page.getByRole('searchbox').fill('personal link')
  expect(await page.locator('article').count()).toBe(1)
  await shot('offline')
  await context.setOffline(false)
  expect(
    requests.filter((u) => /secret\.example|publisher\.example|Keep.this.note/i.test(u))
  ).toEqual([])
  expect(errors).toEqual([])
  console.log(
    'Verified constrained search, filters, shortcuts, notes, comparison, history, mixed collections, private links, following, read marks and offline profile.'
  )
} catch (error) {
  if (Bun.env.PROFILE_SHOTS) await page.screenshot({ path: Bun.env.PROFILE_SHOTS + '/failed.png' })
  console.error(page.url(), (await page.locator('main').first().textContent())?.slice(0, 650))
  throw error
} finally {
  await browser.close()
}
