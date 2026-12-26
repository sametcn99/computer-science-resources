import { expect } from 'bun:test'
import { chromium } from 'playwright'
import { localNames } from '../web/app/agent-guidance'
import { installClient, invokeTool, localTestOrigin, waitForTools } from './webmcp-browser'

const baseURL = localTestOrigin(3000)
const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] })
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 820 },
    reducedMotion: 'reduce'
  })
  await installClient(page)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(8000)
  let allow = false
  page.on('dialog', (dialog) => (allow ? dialog.accept() : dialog.dismiss()))
  const call = (name: string, input: object = {}, read = true) =>
    invokeTool(page, name, input, read)
  const profile = () => page.evaluate(() => localStorage.getItem('csbuddy-profile-v1'))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const close = async (name = 'Discard') => {
    await button(name).click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
  }
  await page.goto('/resources?price=free&q=private-text')
  const archive = [...localNames.archive, 'browse_collection', 'search_resources']
  console.log(
    'Archive ready (ms)',
    Math.round(await waitForTools(page, archive, ['preview_rss_view']))
  )
  expect(await call('get_current_context')).toEqual({ cancelled: true })
  allow = true
  expect(await call('get_current_context')).toEqual({
    area: 'archive',
    collection: '/',
    price: 'free'
  })
  const slugs = ['sqlbolt.com', 'sql-practice.com']
  const before = await profile()
  const compare = (values: string[]) =>
    call('preview_resource_comparison', { slugs: values }, false)
  expect((await compare([slugs[0], slugs[0]])).error).toBeTruthy()
  expect((await compare([slugs[0], 'missing-item'])).error).toBeTruthy()
  expect(await compare(slugs)).toEqual({ opened: true, saved: false, count: 2 })
  await page.getByRole('dialog').getByRole('table').waitFor()
  expect(await profile()).toBe(before)
  expect((await compare(slugs)).error).toBeTruthy()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTrue()
  await close()
  expect(await profile()).toBe(before)
  await compare(slugs)
  await close('Save comparison')
  const saved = JSON.parse((await profile())!)
  expect(saved.compared.map((r: { slug: string }) => r.slug)).toEqual(slugs)
  allow = false
  await compare(slugs.toReversed())
  await button('Replace comparison').click()
  await close()
  expect(JSON.parse((await profile())!).compared).toEqual(saved.compared)
  await call('draft_collection', { name: 'Practice', slugs }, false)
  await close('Save collection')
  expect(JSON.parse((await profile())!).collections.at(-1).urls).toEqual(
    saved.compared.map((r: { url: string }) => r.url)
  )
  await call(
    'draft_study_plan',
    { name: 'Practice', sessions: [{ slug: slugs[0], task: 'Write a WHERE clause.' }] },
    false
  )
  await page.getByText('Write a WHERE clause.').waitFor()
  expect(await button('Save collection').isDisabled()).toBeTrue()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button('Download plan').click()
  ])
  expect(await Bun.file(await download.path()).text()).toContain('WHERE clause')
  await close()
  await page.goto('/resources?saved=1')
  await waitForTools(page, ['browse_collection'])
  await page.getByRole('searchbox').first().waitFor()
  await waitForTools(
    page,
    ['browse_collection'],
    archive.filter((n) => n !== 'browse_collection')
  )
  await page.goto('/rss?topic=Original')
  console.log(
    'RSS ready (ms)',
    Math.round(
      await waitForTools(
        page,
        [...localNames.rss, 'search_rss_posts'],
        ['search_resources', 'draft_collection', 'manage_rss_connection']
      )
    )
  )
  const prev = page.url()
  const open = () => call('preview_rss_view', { query: 'SQL', days: '7' }, false)
  expect((await open()).saved).toBeFalse()
  await button('Undo preview').waitFor()
  expect(page.url()).toBe(prev)
  expect((await open()).error).toBeTruthy()
  await button('Undo preview').click()
  expect(page.url()).toBe(prev)
  allow = true
  expect((await call('get_current_context')).topics).toEqual(['Original'])
  await open()
  await button('Keep filters').click()
  expect(new URL(page.url()).searchParams.get('q')).toBe('SQL')
  expect(
    (await call('get_most_read_posts', { window: '7d', limit: 1 })).rows.length
  ).toBeLessThanOrEqual(1)
  const ranked = [1, 2, 3].map((id) => ({
    title: 'Article ' + id,
    articleId: String(id),
    opens: 10 - id,
    url: 'https://example.org/' + id,
    published: null,
    summary: '',
    source: { name: 'Example', url: 'https://example.org/', topic: 'Databases' }
  }))
  await page.route('**/rss/most-read.json?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    expect(params.get('window')).toBe('7d')
    expect(params.get('topic')).toBe('Databases')
    await route.fulfill({
      json: {
        version: 'fixture',
        total: 3,
        next: null,
        rows: ranked.slice(Number(params.get('after')))
      }
    })
  })
  const ranking = { window: '7d', topics: ['Databases'], limit: 2 }
  const first = await call('get_most_read_posts', ranking)
  expect(first).toMatchObject({ total: 3, rows: ranked.slice(0, 2), next: 2 })
  const last = await call('get_most_read_posts', { ...ranking, after: first.next })
  expect(last).toMatchObject({ total: 3, rows: ranked.slice(2), next: null })
  const feed = await call('search_rss_posts', { limit: 1 })
  if (feed.rows.length) {
    const url = feed.rows[0].url
    expect((await call('get_rss_article', { url, version: feed.version })).url).toBe(url)
    expect((await call('get_rss_article', { url, version: 'expired' })).status).toBe(409)
  }
  expect((await call('get_rss_article', { url: 'https://example.invalid/missing' })).status).toBe(
    404
  )
  await page.close()
  // Exercise the draft contract even on Chromium versions that only expose modelContext.
  const modern = await browser.newPage({ baseURL })
  await modern.addInitScript(() => {
    const tools = new Map<string, object>()
    const source = new EventTarget()
    Object.defineProperty(window, 'toolManager', {
      configurable: true,
      value: {
        registerTool(
          {
            name,
            execute,
            naturalLanguageProperties: props
          }: { name: string; execute: unknown; naturalLanguageProperties: Record<string, unknown> },
          { signal }: { signal: AbortSignal }
        ) {
          if (!props.description || !props.outputSchema || !props.inputSchema || tools.has(name))
            throw Error('Invalid or duplicate tool')
          tools.set(name, { name, execute, ...props })
          source.dispatchEvent(new Event('change'))
          signal.addEventListener('abort', () => {
            tools.delete(name)
            source.dispatchEvent(new Event('change'))
          })
        }
      }
    })
    Object.defineProperty(window, 'ToolSource', {
      configurable: true,
      value: class extends EventTarget {
        constructor() {
          super()
          source.addEventListener('change', () => this.dispatchEvent(new Event('change')))
        }
        get tools() {
          return [...tools.values()]
        }
      }
    })
  })
  await installClient(modern)
  await modern.route('**/api/webmcp?*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 450))
    await route.continue()
  })
  await modern.goto('/resources')
  await waitForTools(modern, ['browse_collection', 'draft_collection'])
  const result = await invokeTool(modern, 'browse_collection', { query: 'SQL', view: 'compact' })
  expect(result.resources[0].slug).toBeTruthy()
  expect(result.resources[0].description).toBeUndefined()
  await modern.close()
  const fallback = await browser.newPage({ baseURL })
  await fallback.addInitScript(() => {
    Object.defineProperty(document, 'modelContext', { value: undefined })
    Object.defineProperty(window, 'toolManager', { value: undefined })
  })
  await fallback.goto('/rss')
  await fallback.getByRole('button', { name: 'Ask AI about RSS' }).click()
  await fallback.getByText(/This browser has no WebMCP registry/).waitFor({ timeout: 6000 })
  await fallback.goto('/resources')
  const search = fallback.getByRole('searchbox').first()
  await search.fill('SQLBolt')
  await search.press('Enter')
  await fallback
    .locator('.results .card')
    .filter({ hasText: /SQLBolt/i })
    .first()
    .waitFor({ timeout: 6000 })
  expect((await fallback.request.get('/api/v1/resources?query=SQLBolt')).ok()).toBeTrue()
  await fallback.close()
  expect(errors).toEqual([])
  console.log(
    'Verified browser context, comparison, collection, plan, RSS views, ranking, lookup and output schemas.'
  )
} finally {
  await browser.close()
}
