import { chromium } from 'playwright'
import { expect } from 'bun:test'
const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    baseURL,
    reducedMotion: 'no-preference',
    viewport: { width: 1380, height: 940 }
  })
  const errors: string[] = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.setDefaultTimeout(8000)
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort()
  )
  const shot = async (name: string) => {
    if (Bun.env.PROFILE_SHOTS)
      await page.screenshot({ path: Bun.env.PROFILE_SHOTS + '/' + name + '.png' })
  }
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const nav = (name: string) =>
    page
      .getByRole('navigation', { name: 'Profile sections' })
      .getByRole('link', { name: new RegExp('^' + name) })
      .first()
      .click()
  const overflow = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true)
  const profile = async () => {
    await page.goto('/profile')
    await page.locator('.overview').waitFor()
  }
  expect((await page.request.get('/discover')).status()).toBe(404)
  await profile()
  await shot('profile-empty')
  const deskStates = async () =>
    new Set(
      await page
        .locator('.desk')
        .evaluate((desk) => desk.getAnimations({ subtree: true }).map((track) => track.playState))
    )
  const pause = button('Pause desk animation')
  expect(await deskStates()).toEqual(new Set(['running']))
  await pause.press('Space')
  const resume = button('Resume desk animation')
  await resume.waitFor()
  expect(await deskStates()).toEqual(new Set(['paused']))
  await resume.press('Enter')
  await pause.waitFor()
  expect(await deskStates()).toEqual(new Set(['running']))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await pause.waitFor({ state: 'hidden' })
  expect((await deskStates()).size).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await pause.waitFor()

  // Compare both sides of the sidebar breakpoint and a narrow phone.
  const widths = [320, 375, 950, 951, 1920]
  const bannerSize = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((card) => {
        const { left, right, height } = card.getBoundingClientRect()
        const { borderRadius, paddingLeft, minHeight } = getComputedStyle(card)
        return { left, right, height, borderRadius, paddingLeft, minHeight }
      })
  const profiles = []
  for (const width of widths) {
    await page.setViewportSize({ width, height: 940 })
    profiles.push(await bannerSize('.profile-banner'))
  }
  // Long course names in inactive slides must not stretch either card.
  await page.goto('/resources/courses/video-courses')
  await page.evaluate(() => document.fonts.ready)
  await page.setViewportSize({ width: widths[0], height: 940 })
  expect(await bannerSize('.spotlight')).toEqual(profiles[0])
  expect(await bannerSize('.sponsor-card')).toEqual(profiles[0])
  await page.goto('/resources')
  await page.evaluate(() => document.fonts.ready)
  for (const [index, width] of widths.entries()) {
    await page.setViewportSize({ width, height: 940 })
    const sponsor = await bannerSize('.sponsor-card')
    expect(await bannerSize('.spotlight')).toEqual(sponsor)
    const profile = profiles[index]
    expect(sponsor).toEqual(profile)
    expect(profile.height).toBe(parseFloat(profile.minHeight))
    const results = await bannerSize('main .results')
    expect([profile.left, profile.right]).toEqual([results.left, results.right])
    await overflow()
  }
  await page.setViewportSize({ width: 1380, height: 940 })
  await page.locator('.card .bookmark').first().click()
  await page.locator('.card .bookmark[aria-pressed=true]').first().waitFor()
  await page.goto('/rss')
  await page.locator('.rss .card .follow-publisher').first().click()
  await page.locator('.rss .card .bookmark').first().click()
  await page.locator('.rss .card .follow-publisher[aria-pressed=true]').first().waitFor()
  await page.locator('.rss .card .bookmark[aria-pressed=true]').first().waitFor()
  await shot('prss')
  const openProfile = async () => {
    expect(await page.locator('header .actions a[href="/profile"]').count()).toBe(0)
    await page.getByRole('link', { name: 'Profile', exact: true }).click()
    await page.locator('.overview').waitFor()
  }
  await openProfile()
  await page.locator('.overview .follow-publisher[aria-pressed=true]').waitFor()
  expect(await page.locator('.overview .item').count()).toBe(3)
  await page.waitForTimeout(450)
  await shot('profile-full')
  await nav('Following')
  await button('Latest posts').click()
  await page.locator('.item-link').first().waitFor()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Post layout').selectOption('compact')
  await page.reload()
  await page.getByLabel('Post layout').waitFor()
  expect(await page.getByLabel('Post layout').inputValue()).toBe('compact')
  await shot('profile-settings')
  const libraryRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/profile/library.json')
      libraryRequests.push(request.url())
  })
  await nav('Collections')
  await page.getByLabel('Collection name').fill('Systems')
  await button('Create collection').click()
  await button('Add bookmarked resources').click()
  await button('In collection').click()
  await page.getByRole('button', { name: /^Remove .+ from collection$/ }).waitFor()
  await button('New collection').click()
  await page.getByLabel('Collection name').fill('Web')
  await button('Create collection').click()
  expect(libraryRequests).toHaveLength(0)
  await button('Add resources').click()
  await button('Filters').click()
  await page.getByLabel('Price', { exact: true }).selectOption('free')
  await page.getByLabel('Technology or resource').fill('FreeCodeCamp')
  await button('Add FreeCodeCamp to collection').click()
  expect(libraryRequests).toHaveLength(1)
  await button('In collection').click()
  await button('Remove FreeCodeCamp from collection').click()
  await page.getByText('No resources yet').waitFor()
  await button('Rename collection').click()
  await page.getByLabel('Collection name').fill('Systems')
  expect(await button('Save name').isDisabled()).toBe(true)
  await page.getByLabel('Collection name').fill('Web fundamentals')
  await button('Save name').click()
  await page.getByRole('heading', { name: 'Web fundamentals' }).waitFor()
  await button('Delete collection').click()
  await button('Confirm deletion').click()
  await page.getByRole('heading', { name: 'Systems' }).waitFor()
  await page.getByRole('link', { name: 'Import & export' }).click()
  const pending = page.waitForEvent('download')
  await button('Export library').click()
  const file = await (await pending).path()
  const data = await Bun.file(file).json()
  expect(data.settings.done).toBeUndefined()
  expect(data.settings.follows.length).toBe(1)
  expect(data.reader.saved.length).toBe(1)
  expect(data.resources.length).toBe(1)
  expect(data.settings.collections[0].urls).toEqual(data.resources)
  expect(data.version).toBe(4)
  expect(data.reader.read).toEqual([])
  expect(data.snapshots[data.resources[0]].row.url).toBe(data.resources[0])
  await shot('profile-transfer')
  await nav('Overview')
  await page.locator('.overview .item .mini').first().click()
  await page.locator('.overview .item .mini').first().click()
  await page.locator('.overview .follow-publisher').click()
  expect(await page.locator('.overview .item').count()).toBe(0)
  await page.getByRole('link', { name: 'Import & export' }).click()
  await page.locator('input[type=file]').first().setInputFiles(file)
  await button('Confirm import').click()
  await page.getByText('Import complete.').waitFor()
  await profile()
  await page.locator('.overview .follow-publisher').waitFor()
  expect(await page.locator('.overview .item').count()).toBe(3)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/resources')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await openProfile()
  await page.locator('.overview .follow-publisher').waitFor()
  await shot('profile-mobile')
  for (const m of ['Overview', 'Saved posts', 'Favorites', 'Following', 'Collections']) {
    await nav(m)
    await page.waitForTimeout(160)
    await overflow()
  }
  for (const path of [
    '/profile#settings',
    '/profile#transfer',
    '/rss',
    '/resources',
    '/resources/articles-research/personal-blogs'
  ]) {
    await page.goto(path)
    await page.waitForTimeout(450)
    await overflow()
    if (path === '/rss') await shot('rss-mobile')
    if (path.endsWith('blogs')) await shot('blogs-mobile')
  }
  const blog = page.locator('.card[data-followable]').first()
  await blog.locator('.follow-publisher').click()
  await blog.locator('.follow-publisher[aria-pressed=true]').waitFor()
  await blog.locator('h2 a').click()
  await page.locator('.detail-tools .follow-publisher[aria-pressed=true]').waitFor()
  await page.locator('.detail-tools .follow-publisher').click()
  await page.locator('.detail-tools .follow-publisher[aria-pressed=false]').waitFor()
  await overflow()
  // Without feed data, the blog category alone must never enable Follow.
  const metaRoute = '**/rss/meta.json?resources=1'
  await page.route(metaRoute, (route) =>
    route.fulfill({ json: { count: 0, resources: [], followable: [] } })
  )
  await page.reload()
  await page.waitForLoadState('networkidle')
  expect(await page.locator('.detail-tools .follow-publisher').count()).toBe(0)
  await page.unroute(metaRoute)
  // Feeds with no current articles link to the resource instead of an empty reader.
  const quiet = 'https://blog.codinghorror.com/'
  const detail = '/resource/blog.codinghorror.com'
  await page.goto('/resources?' + new URLSearchParams({ q: quiet }))
  const quietLink = page.getByRole('link', { name: 'View RSS details for Coding Horror' })
  await quietLink.waitFor({ state: 'attached' })
  if (!(await quietLink.isVisible()))
    await page.locator('.source-stack').filter({ has: quietLink }).locator('summary').click()
  expect(await quietLink.getAttribute('href')).toBe(detail + '#rss-feed')
  await quietLink.click()
  await page.waitForURL('**' + detail + '#rss-feed')
  const info = page.getByRole('region', { name: 'RSS feed' })
  await info.getByText('No posts in CSBuddy from the last 30 days.').waitFor()
  expect(await info.getByRole('link', { name: 'Open original feed' }).getAttribute('href')).toBe(
    quiet + 'rss/'
  )
  expect(await info.locator('a[href^="/rss?"]').count()).toBe(0)
  await page.locator('.detail-tools .follow-publisher').waitFor()
  await overflow()
  await shot('quiet-feed')
  await page.setViewportSize({ width: 1380, height: 940 })
  expect(
    await info.evaluate((card) => {
      const parent = card.parentElement!
      const style = getComputedStyle(parent)
      const available =
        parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return card.getBoundingClientRect().width < available
    })
  ).toBe(true)
  await page.setViewportSize({ width: 320, height: 812 })
  await overflow()
  await page.setViewportSize({ width: 375, height: 812 })
  // A post published under an alias should open the correct reader filter.
  const canonical = 'https://publisher.example/'
  await page.route(metaRoute, (route) =>
    route.fulfill({ json: { count: 1, resources: [[canonical, quiet]], followable: [quiet] } })
  )
  await page.reload()
  const viewPosts = info.getByRole('link', { name: 'View posts in CSBuddy' })
  await viewPosts.waitFor()
  expect(await viewPosts.getAttribute('href')).toBe(
    '/rss?' + new URLSearchParams({ source: canonical })
  )
  expect(await info.getByText(/No posts/).count()).toBe(0)
  await page.unroute(metaRoute)
  // A pinned feed outside personal blogs remains followable between publications.
  const directory = await (await page.request.get('/profile/library.json')).json()
  const discord = directory.find((r: { url: string }) => r.url === 'https://discord.com/blog/')
  const detailFollow = page.locator('.detail-tools .follow-publisher')
  await page.goto('/resource/' + discord.slug)
  await detailFollow.waitFor()
  await shot('resource-mobile')
  for (const width of [320, 601, 801, 951, 1250, 1380]) {
    await page.setViewportSize({ width, height: 820 })
    await overflow()
  }
  expect((await detailFollow.boundingBox())?.height).toBe(
    (await page.locator('.detail-actions .share-resource').boundingBox())?.height
  )
  await shot('resource-desktop')
  await detailFollow.click()
  await page.goto('/profile#following')
  await page.getByRole('button', { name: 'Unfollow ' + discord.name, exact: true }).click()
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/resource/crackmes.one')
  await page.locator('.detail-tools').waitFor()
  await page.waitForLoadState('networkidle')
  expect(await detailFollow.count()).toBe(0)
  expect(await info.count()).toBe(0)
  await page.goto('/resources/interactive/sql-practice')
  await page.locator('ol a[href*="/resource/"]').first().waitFor()
  expect(await page.locator('ol input[type=checkbox]').count()).toBe(0)
  await page.goto('/rss')
  await page.locator('.source-stack .follow-publisher').first().click()
  await page.locator('.source-stack .follow-publisher[aria-pressed=true]').first().waitFor()
  await page.setViewportSize({ width: 320, height: 740 })
  await overflow()
  await page.goto('/profile#transfer')
  await page.waitForTimeout(400)
  await overflow()
  expect(errors).toEqual([])
  console.log(
    'Verified profile, saves, follows, local settings, collections, restore, mobile and retired route.'
  )
} finally {
  await browser.close()
}
