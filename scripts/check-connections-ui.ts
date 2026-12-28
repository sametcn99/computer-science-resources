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
page.on('dialog', (d) =>
  /^(Remove this key|Remove passkey)/.test(d.message()) ? d.accept() : d.dismiss()
)
page.setDefaultTimeout(15000)
const btn = (name: string) => page.getByRole('button', { name, exact: true })
const click = (name: string) => btn(name).click()
const txt = (t: string) => page.getByText(t, { exact: true })
const base = 'http://localhost:3010/rss'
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
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true
    }
  })
  const response = await page.goto(base)
  assert(response?.headers()['content-security-policy'].includes("'nonce-"))
  assert.equal(await page.locator('script[data-website-id]').count(), 0)
  await click('More feed actions')
  await click('Connections')
  await click('New connection')
  await click('Continue with Private')
  await txt('Private · Preview').waitFor()
  assert.equal(ids.length, 0)
  await click('Close connections')
  await page.locator('button[aria-label="More feed actions"]:focus').waitFor()
  await click('More feed actions')
  await click('Connections')
  await click('Messaging')
  await page.getByRole('searchbox', { name: 'Search recipes' }).fill('Telegram')
  await txt('Sample payload').first().click()
  await page.getByRole('button', { name: /Telegram Tech Digest/ }).waitFor()
  assert.equal(await page.getByRole('button', { name: /Discord Project Watch/ }).count(), 0)
  await check()
  await page.getByRole('searchbox', { name: 'Search recipes' }).fill('Most Read')
  await page.getByRole('button', { name: /Telegram Most Read/ }).click()
  await click('Continue with Hosted')
  await click('Filters')
  assert.equal(await page.getByLabel('Article selection').inputValue(), '24h')
  assert.equal(await page.getByLabel('Top articles').inputValue(), '5')
  await check()
  await click('Delivery')
  assert.equal(
    await page.getByRole('combobox', { name: 'Send', exact: true }).inputValue(),
    'Daily'
  )
  await click('Destination')
  await click('Cancel')
  await click('New connection')
  await click('Continue with Hosted')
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
  await click('Continue with Hosted')
  await page.getByPlaceholder('Engineering news').fill('Personal')
  await click('Personal feed')
  await click('Next')
  await page.getByLabel('Saved views').selectOption('most-read-week')
  assert.equal(await page.getByLabel('Article selection').inputValue(), '7d')
  await click('Create feed')
  await txt('Connection active').waitFor()
  const backup = page.waitForEvent('download')
  await click('Download backup')
  const file = await (await backup).path()
  await click('Done')
  const session = (await context.cookies()).find((c) => c.name === 'csbuddy-demo')
  assert(session?.httpOnly && session.sameSite === 'Strict')
  assert.equal(await page.evaluate(() => localStorage.getItem('csbuddy.connections.v1')), null)
  await txt('Access & recovery').first().click()
  await click('Security & devices')
  const root = 'http://localhost:3010/api/v1/rss/connections'
  const owner = ids[0].id
  const headers = {
    'x-csbuddy': 'connections',
    'x-csbuddy-browser': '1',
    origin: 'http://localhost:3010'
  }
  const csrf = (await (await context.request.get(root + '/session', { headers })).json()).csrf
  const url = root + '/' + owner
  assert.equal(
    (await context.request.post(url + '/issue', { headers, data: { scopes: ['read'] } })).status(),
    401
  )
  const authorized = { ...headers, 'x-csrf': csrf }
  assert.equal(
    (
      await context.request.post(url + '/issue', {
        headers: { ...authorized, origin: 'https://invalid.example' },
        data: { scopes: ['read'] }
      })
    ).status(),
    403
  )
  const { key } = await (
    await context.request.post(url + '/issue', { headers: authorized, data: { scopes: ['read'] } })
  ).json()
  const scoped = { 'x-csbuddy': 'connections', authorization: 'Bearer ' + key }
  const item = await (await context.request.get(url, { headers: scoped })).json()
  assert(item.id === owner && !('feedToken' in item))
  assert.equal(
    (await context.request.post(url + '/pause', { headers: scoped, data: {} })).status(),
    403
  )
  const { code } = await (
    await context.request.post(url + '/pair', { headers: authorized, data: {} })
  ).json()
  const paired = await browser.newContext()
  const pairCsrf = (await (await paired.request.get(root + '/session', { headers })).json()).csrf
  const redeem = () =>
    paired.request.post(url + '/pair-login', {
      headers: { ...headers, 'x-csrf': pairCsrf },
      data: { code }
    })
  assert.equal((await redeem()).status(), 200)
  assert.equal((await redeem()).status(), 403)
  await click('Add passkey')
  await btn('Remove passkey').waitFor()
  assert.equal((await context.request.get(url, { headers: scoped })).status(), 403)
  assert.equal(
    (await paired.request.get(url, { headers: { ...headers, 'x-csrf': pairCsrf } })).status(),
    428
  )
  await paired.close()
  const protectedId = ids[0]
  const guarded = await fetch('http://127.0.0.1:3010/api/v1/rss/connections/' + protectedId.id, {
    headers: { 'x-csbuddy': 'connections', authorization: 'Bearer ' + protectedId.token }
  })
  assert.equal(guarded.status, 403)
  await click('Remove passkey')
  await btn('Add passkey').waitFor()
  await txt('More actions').first().click()
  await click('Share recipe')
  await click('Copy recipe link')
  const link = await read()
  assert(link.includes('#recipe=') && !link.includes('4319'))
  const other = await context.newPage()
  await other.goto(link)
  await other.getByRole('button', { name: 'Continue with Hosted' }).click()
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
    assert.equal(
      (
        await fetch('http://127.0.0.1:3010/api/v1/rss/connections/' + d.id, {
          method: 'DELETE',
          headers: { 'x-csbuddy': 'connections', authorization: 'Bearer ' + d.token }
        })
      ).status,
      200
    )
  }
  await browser.close()
}
