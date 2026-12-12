import { chromium } from 'playwright'
import { mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { vaultService } from '../vault-sync/server'
import assert from 'node:assert/strict'
import { sample } from '../shared/connections'
const t = mkdtempSync(tmpdir() + '/private-app-')
const vault = vaultService(':memory:')
const source = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(r) {
    const path = new URL(r.url).pathname
    if (path.startsWith('/api/v2/')) return vault.handle(r)
    if (path === '/rss/most-read.json') {
      const params = new URL(r.url).searchParams
      assert.equal(params.get('window'), '7d')
      const first = params.get('after') === '0'
      return Response.json({
        rows: [
          {
            ...sample,
            title: first ? 'First' : 'Ranked SQLite',
            url: sample.url + (first ? '1' : '2'),
            articleId: first ? '1' : '2',
            published: new Date().toISOString(),
            expiresAt: Date.now() + 86400000,
            opens: first ? 10 : 5
          }
        ],
        total: 2,
        next: first ? 1 : null
      })
    }
    if (path === '/rss/posts.json')
      return Response.json([{ ...sample, published: new Date().toISOString() }])
    return Response.json({ latest: 1, events: [] })
  }
})
const file = t + '/key'
const binary = '.cache/private/csbuddy-connections'
const processFor = (profile: string, ...args: string[]) =>
  Bun.spawn([binary, ...args], {
    env: {
      ...process.env,
      PRIVATE_STORAGE: t + '/' + profile,
      PRIVATE_ORIGIN: source.url.origin,
      PRIVATE_SYNC: '1'
    },
    stderr: 'inherit',
    stdout: 'ignore'
  })
const browser = await chromium.launch()
const address = 'http://127.0.0.1:4325'
const name = 'Secret ' + crypto.randomUUID()
const delay = async (test: () => boolean) => {
  for (let i = 0; i < 130; i++) {
    if (test()) return
    await Bun.sleep(100)
  }
  throw Error('Private runtime not ready')
}
try {
  assert.equal(await processFor('data', 'init', file).exited, 0)
  const child = processFor('data', 'serve', file)
  try {
    await delay(() => existsSync(t + '/data/access'))
    const code = readFileSync(t + '/data/access', 'utf8')
    const page = await browser.newPage()
    page.setDefaultTimeout(6000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.name))
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await page.goto(address)
    await page.getByLabel('Local session code').fill(code)
    await click('Unlock')
    await click('New connection')
    await page.getByPlaceholder('Engineering news').fill(name)
    await click('Personal feed')
    await click('Next')
    await click('Create feed')
    await page.getByText(name, { exact: true }).waitFor()
    const call = (origin: string) =>
      fetch(address + '/local', {
        method: 'POST',
        headers: { origin, authorization: 'Bearer ' + code },
        body: JSON.stringify({ action: 'list' })
      })
    assert.equal((await call('https://example.org')).status, 403)
    const data = await (await call(address)).json()
    const feed = await fetch('http://127.0.0.1:4326/feeds/' + data.items[0].feedToken + '.json')
    assert.equal(feed.status, 200)
    assert.equal((await feed.json()).items[0].title, sample.title)
    await click('Edit')
    await click('Filters')
    await page.getByLabel('Article selection').selectOption('7d')
    await page.getByLabel('Search words').fill('SQLite')
    await page.getByText('1 of 2 sampled Most Read articles match').waitFor()
    await click('Save changes')
    await page.getByText(/Most Read 7d/).waitFor()
    const ranked = await fetch('http://127.0.0.1:4326/feeds/' + data.items[0].feedToken + '.json')
    assert.equal((await ranked.json()).items[0].title, 'Ranked SQLite')
    await delay(() => !!vault.db.query('SELECT 1 FROM vaults WHERE revision>=2').get())
    assert(!JSON.stringify(vault.db.query('SELECT * FROM vaults').all()).includes(name))
    assert.deepEqual(errors, [])
  } finally {
    child.kill()
    await child.exited
  }
  const second = processFor('second', 'serve', file)
  try {
    await delay(() => existsSync(t + '/second/access'))
    const code = readFileSync(t + '/second/access', 'utf8')
    let restored = false
    for (let i = 0; i < 40 && !restored; i++) {
      await Bun.sleep(100)
      const res = await fetch(address + '/local', {
        method: 'POST',
        headers: { origin: address, authorization: 'Bearer ' + code },
        body: JSON.stringify({ action: 'list' })
      })
      const info = await res.json()
      restored =
        info.items?.[0]?.config.name === name &&
        info.syncMessage === 'Another delivery device is active'
    }
    assert(restored)
  } finally {
    second.kill()
    await second.exited
  }
  assert.equal(await processFor('data', 'export', file, t + '/backup').exited, 0)
  assert(!readFileSync(t + '/backup').includes(name))
  assert.equal(await processFor('restored', 'restore', file, t + '/backup').exited, 0)
  assert.equal(await processFor('new', 'init', t + '/newkey').exited, 0)
  assert.equal(await processFor('data', 'rekey', file, t + '/newkey', t + '/newbackup').exited, 0)
  assert.equal(await processFor('new', 'restore', t + '/newkey', t + '/newbackup').exited, 0)
  console.log(
    'Verified compiled Private app, local management, feed delivery, encrypted sync, backup, restore and root replacement.'
  )
} finally {
  source.stop(true)
  vault.db.close()
  await browser.close()
  rmSync(t, { recursive: true, force: true })
}
