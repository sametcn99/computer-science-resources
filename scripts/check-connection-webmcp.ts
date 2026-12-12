import { expect } from 'bun:test'
import { chromium } from 'playwright'
import { initial } from '../shared/connections'
import { connectionGuide } from '../web/app/agent-guidance'

const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] })
try {
  const page = await browser.newPage({
    baseURL: 'http://127.0.0.1:3010',
    viewport: { width: 375, height: 840 }
  })
  page.setDefaultTimeout(6500)
  const id = crypto.randomUUID()
  const delivery = crypto.randomUUID()
  const token = 'a'.repeat(64)
  const replacement = 'b'.repeat(64)
  const privateFeed = 'c'.repeat(64)
  const secret = 'private-fixture-value'
  let allow = false
  const writes: string[] = []
  const errors: string[] = []
  let requests = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (dialog) => (allow ? dialog.accept() : dialog.dismiss()))
  await page.addInitScript(
    ({ id, token }) =>
      localStorage.setItem('csbuddy.connections.v1', JSON.stringify({ [id]: token })),
    { id, token }
  )
  // Intercept the entire management API. No test can contact a real destination.
  await page.route('**/api/v1/rss/connections**', async (route) => {
    if (route.request().url().endsWith('/session'))
      return route.fulfill({ json: { csrf: 'test', ids: [] } })
    requests++
    const request = route.request()
    const path = new URL(request.url()).pathname
    const auth = request.headers().authorization
    if (
      auth !== (requests === 1 ? 'Bearer ' + token : undefined) ||
      !path.startsWith('/api/v1/rss/connections/' + id)
    )
      errors.push('unexpected management request')
    if (request.method() === 'GET')
      return route.fulfill({
        json: {
          id,
          status: 'active',
          host: secret,
          feedToken: privateFeed,
          config: {
            ...initial,
            name: 'Fixture',
            headers: secret,
            secret,
            url: secret,
            template: secret,
            telegramChatId: secret,
            query: secret
          },
          lastCode: 429,
          stats: { delivered: 2, pending: 0, failed: 1 },
          deliveries: [
            {
              id: delivery,
              status: 'failed',
              code: 429,
              attempts: 3,
              created: 123,
              due: 456,
              duration: 5,
              body: secret
            }
          ]
        }
      })
    const action = request.method() === 'DELETE' ? 'delete' : path.split('/').pop()!
    writes.push(action)
    if (action === 'retry') expect(request.postDataJSON()).toEqual({ delivery })
    return route.fulfill({ json: action === 'rotate' ? { token: replacement } : {} })
  })
  type Tool = { name: string; annotations?: { readOnlyHint?: boolean } }
  type Context = {
    getTools(): Promise<Tool[]>
    executeTool(tool: Tool, input: object): Promise<string>
  }
  await page.goto('/rss')
  const expected = Object.keys(connectionGuide)
  await page.evaluate(async (names) => {
    const context = (document as Document & { modelContext: Context }).modelContext
    const deadline = performance.now() + 10000
    while (performance.now() < deadline) {
      const tools = await context.getTools()
      if (names.every((name) => tools.some((t) => t.name === name))) return
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    throw Error('Connections WebMCP registration timed out')
  }, expected)
  async function invoke(name: keyof typeof connectionGuide, input: object = {}) {
    const raw = await page.evaluate(
      async ({ name, input }) => {
        const c = (document as Document & { modelContext: Context }).modelContext
        const tool = (await c.getTools()).find((t) => t.name === name)!
        if (!!tool.annotations?.readOnlyHint !== /^(list|get|preview|sample)_/.test(name))
          throw Error('wrong annotation ' + name)
        return c.executeTool(tool, input)
      },
      { name, input }
    )
    for (const value of [token, replacement, privateFeed, secret])
      expect(raw.includes(value), 'private result').toBeFalse()
    return JSON.parse(raw)
  }
  const close = async () => {
    await page.getByRole('button', { name: 'Close connections' }).click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
  }
  const publicTools = await (await page.request.get('/api/webmcp')).json()
  expect(publicTools).toHaveLength(8)
  for (const tool of expected) {
    expect(publicTools.some((t: Tool) => t.name === tool)).toBeFalse()
    expect((await page.request.post('/api/webmcp', { data: { tool, input: {} } })).status()).toBe(
      404
    )
  }
  await page.getByRole('button', { name: 'Ask AI about RSS' }).click()
  await page.getByText('Prepare a Telegram digest', { exact: true }).waitFor()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTrue()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const hits = await invoke('sample_rss_connection_matches', {})
  expect(hits.checked).toBeLessThanOrEqual(24)
  expect(hits.matched).toBe(hits.checked)
  expect(hits.articles.length).toBeLessThanOrEqual(5)
  const discovery = await invoke('list_rss_connection_recipes')
  const ranked = await invoke('list_rss_connection_recipes', { query: 'most read' })
  expect(ranked.recipes).toHaveLength(4)
  expect(await invoke('preview_rss_connection', { recipe: 'Most Read Daily' })).toMatchObject({
    mostRead: '24h',
    limit: 5,
    hours: 0,
    schedule: 'Daily'
  })
  expect(
    await invoke('preview_rss_connection', { recipe: 'Slack Most Read in Engineering' })
  ).toMatchObject({ mostRead: '7d', topics: ['Engineering Publications'], schedule: 'Weekly' })
  expect(
    (await invoke('sample_rss_connection_matches', { mostRead: '24h' })).checked
  ).toBeLessThanOrEqual(24)
  for (const recipe of discovery.recipes)
    expect((await invoke('preview_rss_connection', { recipe: recipe.title })).sample).toBeTruthy()
  for (const [provider, options] of Object.entries(discovery.layouts) as [string, string[]][]) {
    for (const layout of options)
      expect(
        (await invoke('preview_rss_connection', { provider, layout })).sample,
        provider + ' ' + layout
      ).toBeTruthy()
  }
  expect(
    (await invoke('preview_rss_connection', { provider: 'Telegram', telegram: { silent: true } }))
      .sample
  ).toContain('"disable_notification":true')
  expect(
    (await invoke('preview_rss_connection', { provider: 'Discord', layout: 'Block Kit' })).error
  ).toBeTruthy()
  expect((await invoke('list_rss_connections')).cancelled).toBeTrue()
  expect(requests).toBe(0)
  expect(
    (await invoke('draft_rss_connection', { name: 'My draft', feedOnly: true })).saved
  ).toBeFalse()
  await page.getByRole('button', { name: 'Continue with Hosted' }).click()
  const name = page.getByPlaceholder('Engineering news')
  expect(await name.inputValue()).toBe('My draft')
  expect(requests).toBe(0)
  await name.fill('Keep me')
  expect((await invoke('draft_rss_connection', { name: 'Overwrite' })).error).toBeTruthy()
  expect(await name.inputValue()).toBe('Keep me')
  allow = true
  await close()
  expect((await invoke('list_rss_connections')).connections[0].id).toBe(id)
  expect((await invoke('get_rss_connection', { id })).stats.failed).toBe(1)
  expect((await invoke('list_rss_deliveries', { id, failedOnly: true })).deliveries[0].id).toBe(
    delivery
  )
  await invoke('edit_rss_connection', { id, changes: { name: 'Review' } })
  expect(await name.inputValue()).toBe('Review')
  await close()
  await invoke('open_rss_connections', { section: 'Import' })
  await page.getByRole('button', { name: 'Import', exact: true }).waitFor()
  await close()
  allow = false
  expect((await invoke('manage_rss_connection', { id, action: 'delete' })).cancelled).toBeTrue()
  expect(writes).toHaveLength(0)
  allow = true
  const actions = [
    'test',
    'retry',
    'pause',
    'resume',
    'rotate-feed',
    'disable-feed',
    'rotate',
    'delete'
  ]
  for (const action of actions) {
    const result = await invoke('manage_rss_connection', {
      id,
      action,
      ...(action === 'retry' ? { delivery } : {})
    })
    expect(result.accepted, action).toBeTrue()
    await close()
  }
  expect(writes).toEqual(actions)
  expect(await page.evaluate(() => localStorage.getItem('csbuddy.connections.v1'))).toBe('{}')
  await page.goto('/agents#connections')
  await page.locator('#connections').waitFor()
  for (const name of expected)
    expect(await page.locator('#connections').textContent()).toContain(name)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTrue()
  expect(
    await page.evaluate(async (names) => {
      const context = (document as Document & { modelContext: Context }).modelContext
      return (await context.getTools()).some((t) => names.includes(t.name))
    }, expected)
  ).toBeFalse()
  expect(errors).toEqual([])
  console.log(
    'Verified native browser Connections tools, recipe previews, private data boundaries, confirmation, drawer and mocked writes.'
  )
} finally {
  await browser.close()
}
