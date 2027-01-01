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
