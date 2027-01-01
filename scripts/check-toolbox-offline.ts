import { chromium } from 'playwright'
import { expect } from 'bun:test'
import { localTestOrigin } from './webmcp-browser'
import { tools, workerFor } from '../web/app/tools/registry'
import { config } from '../web/app/tools/config'

// Favicon and Mermaid have their own offline interactions in check-start.ts.
// Run every other downloadable tool through the real offline shell.
const labs = tools.flatMap(([id, name, , category]) => {
  const { engine, button } = config[id]
  return workerFor(id) === 'lab' && engine && engine !== 'mermaid' && engine !== 'favicon'
    ? [{ id, name, category, button, engine }]
    : []
})
const engines = new Map(labs.map((t) => [t.engine, t]))
const baseURL = localTestOrigin(3000)
const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 860 },
    reducedMotion: 'reduce'
  })
  ctx.setDefaultTimeout(15000)
  const page = await ctx.newPage()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const errors: string[] = []
  const checked = new Map<string, number>()
  const passed: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  async function choose(t: (typeof labs)[number]) {
    await page.getByRole('searchbox', { name: 'Filter local tools' }).fill(t.id)
    await button(t.name).click()
    await page.locator('[data-editor="' + t.id + '"]').waitFor({ state: 'attached' })
  }
  async function openOffline() {
    await ctx.setOffline(true)
    await page.goto('/start', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'CSBuddy · Offline Start' }).waitFor()
    expect(
      await page
        .locator('script[src]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('src')))
    ).toEqual(['/start-kit/offline.js'])
  }
  await page.goto('/start')
  await button('Hide personal items').waitFor()
  await button('Customize Start').click()
  await button('Transfer').click()
  await button('Enable offline Start').click()
  await page.getByText('Ready for offline use.').waitFor({ timeout: 45000 })
  await openOffline()
  const missing = labs.find((t) => t.id === 'jq')!
  await choose(missing)
  await button('Use example').click()
  const original = await page.locator('textarea').first().inputValue()
  await button(missing.button).click()
  await page.getByRole('alert').filter({ hasText: 'Save engine offline' }).waitFor()
  expect(await page.locator('textarea').first().inputValue()).toBe(original)
  await ctx.setOffline(false)
  // A returning browser can still have an obsolete unversioned lab worker.
  // A bad file must not replace a working engine or leave a partial package.
  const legacy = '/start-engines/jq-previous/run.js'
  await page.evaluate(async (path) => {
    await (await caches.open('csbuddy-tool-engines')).put(path, new Response('previous'))
  }, legacy)
  const kitVersion = await page.evaluate(async () =>
    new URL((await navigator.serviceWorker.ready).active!.scriptURL).searchParams.get('v')
  )
  expect(kitVersion).toMatch(/^[0-9a-f]{20}$/)
  let invalid = true,
    attempts = 0
  const jqAsset = '**/start-engines/jq-*/jq.wasm'
  await ctx.route(jqAsset, (route) => {
    attempts++
    return invalid || attempts === 1
      ? route.fulfill({ status: 200, contentType: 'application/wasm', body: 'corrupt' })
      : route.continue()
  })
  const lab = page.waitForRequest((r) => new URL(r.url()).pathname === '/start-kit/lab.js')
  await page.goto('/tools/jq')
  expect(new URL((await lab).url()).searchParams.get('v')).toBe(kitVersion)
  await button('Save engine offline').click()
  await page.getByText(/Could not save the complete engine/).waitFor()
  const entries = () =>
    page.evaluate(async () =>
      (await (await caches.open('csbuddy-tool-engines')).keys()).map((r) => new URL(r.url).pathname)
    )
  expect(await entries()).toEqual([legacy])
  // Simulate a returning user with an incomplete Start kit. A successful
  // save must repair the opted-in kit before retiring the old package.
  await page.evaluate(async (version) => {
    const kit = await caches.open('csbuddy-start-kit-' + version)
    await kit.delete('/start-kit/lab.js', { ignoreSearch: true })
  }, kitVersion)
  invalid = false
  attempts = 0
  await button('Save engine offline').click()
  await button('Remove offline engine').waitFor()
  expect(attempts).toBe(2)
  expect(
    await page.evaluate(
      async (version) =>
        (
          await caches.match('/start-kit/lab.js?v=' + version, {
            cacheName: 'csbuddy-start-kit-' + version
          })
        )?.ok,
      kitVersion
    )
  ).toBe(true)
  expect(await entries()).not.toContain(legacy)
  await ctx.unroute(jqAsset)
  await button('Remove offline engine').click()
  await button('Save engine offline').waitFor()
  expect(await entries()).toEqual([])
  console.log(
    'Verified versioned workers, atomic replacement, damaged downloads, retry and removal.'
  )
  for (const t of engines.values()) {
    await page.goto('/tools/' + t.id)
    await button('Save engine offline').click()
    await button('Remove offline engine').waitFor({ timeout: 45000 })
  }
  console.log('Saved ' + engines.size + ' engine packages. Starting offline examples.')
  await openOffline()
  for (const t of labs) {
    try {
      await choose(t)
      await button('Use example').click()
      await button(t.button).click()
      const output = page.locator('[data-output]')
      await output.waitFor({ timeout: 45000 })
      expect((await output.textContent())?.trim().length).toBeGreaterThan(0)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
      ).toBe(true)
      await button('Clear').click()
      expect(await output.count()).toBe(0)
      checked.set(t.category, (checked.get(t.category) ?? 0) + 1)
      passed.push(t.id)
      if (passed.length % 25 === 0)
        console.log('Checked ' + passed.length + ' offline examples through ' + t.id)
    } catch (err) {
      throw new Error('Offline example failed for ' + t.id, { cause: err })
    }
  }
  expect(errors).toEqual([])
  expect(new Set(passed).size).toBe(labs.length)
  console.log('Offline IDs', JSON.stringify(passed))
  console.log(
    'Verified ' + labs.length + ' offline examples at 360 px.',
    Object.fromEntries(checked)
  )
} finally {
  await browser.close()
}
