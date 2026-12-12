import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 375, height: 810 },
  permissions: ['clipboard-write', 'clipboard-read']
})
const page = await context.newPage()
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.name))
page.on('dialog', (d) => (d.message().startsWith('Remove this key') ? d.accept() : d.dismiss()))
page.setDefaultTimeout(15000)
const btn = (name: string) => page.getByRole('button', { name, exact: true })
const click = (name: string) => btn(name).click()
const txt = (t: string) => page.getByText(t, { exact: true })
const base = 'http://127.0.0.1:3010/rss'
const read = () => page.evaluate(() => navigator.clipboard.readText())
const check = async () => {
  const field = page.locator('[role=dialog] fieldset')
  assert(await field.evaluate((el) => el.scrollWidth <= el.clientWidth))
}
const ids: { id: string; token: string }[] = []
page.on('response', async (r) => {
  if (r.request().method() === 'POST' && r.url().endsWith('/connections') && r.ok()) {
    const d = await r.json()
    if (d.token) ids.push(d)
  }
})
try {
  await page.goto(base)
  await click('Connections')
  await click('Messaging')
  await page.getByRole('searchbox', { name: 'Search recipes' }).fill('Telegram')
  await txt('Sample payload').click()
  await page.getByRole('button', { name: /Telegram Tech Digest/ }).waitFor()
  assert.equal(await page.getByRole('button', { name: /Discord Project Watch/ }).count(), 0)
  await check()
  await click('New connection')
  await click('Use local receiver')
  await click('Close connections')
  assert.equal(await page.getByPlaceholder('Engineering news').inputValue(), 'Local RSS')
  await click('Payload')
  await txt('Test before saving').click()
  await click('Send test')
  const box = page.getByLabel('Draft verification code')
  await box.waitFor()
  const inbox = await (await fetch('http://127.0.0.1:4319/inbox')).text()
  await box.fill(inbox.match(/"challenge":"(\d+)"/)![1])
  await click('Verify & send test')
  await page.getByText(/Test delivered/).waitFor()
  await click('Create connection')
  await txt('Connection active').waitFor()
  await check()
  await click('Test webhook')
  await page.getByText('success 204').first().waitFor({ timeout: 15000 })
  await check()
  await click('Edit')
  await page.getByPlaceholder('Engineering news').fill('Temporary name')
  await click('Payload')
  await txt('Test before saving').click()
  await click('Send test')
  await page.getByText(/Test delivered/).waitFor()
  await click('Destination')
  await page.getByPlaceholder('Engineering news').fill('Local RSS')
  await click('Cancel')
  await click('Pause')
  await click('Resume')
  await page.setViewportSize({ width: 1280, height: 900 })
  await click('New connection')
  await page.getByPlaceholder('Engineering news').fill('Personal')
  await click('Personal feed')
  await click('Next')
  await click('Create feed')
  await txt('Connection active').waitFor()
  const backup = page.waitForEvent('download')
  await click('Download backup')
  const file = await (await backup).path()
  await click('Done')
  await txt('More actions').first().click()
  await click('Share recipe')
  await click('Copy recipe link')
  const link = await read()
  assert(link.includes('#recipe=') && !link.includes('4319'))
  const other = await context.newPage()
  await other.goto(link)
  await other.getByPlaceholder('Engineering news').waitFor({ timeout: 7000 })
  await other.close()
  await click('Forget on this device')
  await txt('Local RSS').waitFor({ state: 'hidden' })
  await click('Import')
  assert(file)
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}')
  })
  await page.getByText(/Invalid private recovery backup/).waitFor()
  const transfer = await page.evaluateHandle(
    (bytes) => {
      const dt = new DataTransfer()
      dt.items.add(new File([new Uint8Array(bytes)], 'backup.json', { type: 'application/json' }))
      return dt
    },
    Array.from(await readFile(file))
  )
  await btn('Import backup')
    .or(page.getByRole('button', { name: /Drop a JSON/ }))
    .first()
    .dispatchEvent('drop', { dataTransfer: transfer })
  await txt('Local RSS').waitFor()
  await txt('Personal').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Verified connection drafts, activation, private backups, public recipes and device access.'
  )
  await check()
} finally {
  for (const d of ids) {
    console.log(
      'cleanup',
      (
        await fetch('http://127.0.0.1:3010/api/v1/rss/connections/' + d.id, {
          method: 'DELETE',
          headers: { 'x-csbuddy': 'connections', authorization: 'Bearer ' + d.token }
        })
      ).status
    )
  }
  await browser.close()
}
