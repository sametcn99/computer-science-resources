import assert from 'node:assert/strict'
import { fixture, samplePreview } from '../../../worker/tests/rss-fixture'
import { publish } from '../../../worker/rss/store'
import { parseFeed } from '../../../worker/rss/feeds'
import { publishCatalogOrder } from '../../../worker/catalog-ranking'
import { rankingCatalog } from '../../../worker/catalog'
import { current } from '../../../shared/rss/publication'
import { summary } from '../common'
import { sample } from '../../../telegram/message'
import { plan } from '../../../telegram/stack'
import { render } from '../../../discord/messages'
import { defaults } from '../../../discord/filters'
import { randomBytes } from 'node:crypto'
import { Device } from '../../../connections/vault'
import { fingerprint } from '../../../shared/vault-protocol'
import { vaultService } from '../../../vault-sync/server'

const now = Math.floor(Date.now() / 86400000) * 86400000
const [mode, output] = Bun.argv.slice(2)
if (mode === 'seed') {
  const db = await fixture(Bun.env.CSBUDDY_STORAGE!, now)
  assert.equal(current(db).count, 100)
  db.run('INSERT INTO previews(url,preview,checked) VALUES(?,?,?)', [
    'https://sqlbolt.com/',
    JSON.stringify(samplePreview),
    now
  ])
  console.log('Rank', publishCatalogOrder(db, await rankingCatalog()))
  db.close()
} else if (mode === 'measure') {
  const results: Record<string, { time: ReturnType<typeof summary>; samples: number[] }> = {}
  async function measure(name: string, probe: () => void | Promise<void>, runs = 30) {
    const samples = []
    for (let i = 0; i < runs + 3; i++) {
      const start = performance.now()
      await probe()
      if (i >= 3) samples.push(performance.now() - start)
    }
    results[name] = { time: summary(samples), samples }
  }
  const base = new URL('https://example.org/')
  const items = Array.from(
    { length: 20 },
    (_, i) => '<item><title>Article ' + i + '</title><link>/post/' + i + '</link></item>'
  )
  const xml = '<rss version="2.0"><channel>' + items.join('') + items[0] + '</channel></rss>'
  await measure('worker.parse.21→20', () => {
    assert.equal(parseFeed(xml, base).length, 20)
  })
  const db = await fixture('worker-sample', now)
  const original = current(db).version
  await measure('worker.publish.unchanged.100', () => {
    publish(db)
    assert.equal(current(db).version, original)
  })
  let revision = 0
  await measure('worker.publish.changed.100', () => {
    const old = current(db).version
    db.run(
      "UPDATE feeds SET posts=json_set(posts,'$[0].title',?) WHERE url='https://example.org/feed/0'",
      ['Revision ' + revision++]
    )
    publish(db)
    assert.equal(current(db).count, 100)
    assert.notEqual(current(db).version, old)
  })
  db.close()
  const settings = {
    token: '',
    channel: '',
    silent: true,
    previews: false,
    reports: false,
    directory: false
  }
  const subscription = {
    guild: '1',
    channel: '2',
    revision: '1',
    start: 0,
    paused: 0,
    count: 0,
    retry: 0,
    attempts: 0,
    last: null,
    error: null,
    filters: defaults()
  }
  for (const count of [1, 11, 180]) {
    const posts = Array.from({ length: count }, (_, i) => ({
      sequence: i,
      post: { ...sample, url: base.href + i, title: 'Database systems ' + i }
    }))
    const rows = posts.map(({ sequence: id, post }) => ({
      id,
      payload: JSON.stringify(post),
      attempts: 0,
      expires: now + 86400000,
      solo: 0
    }))
    await measure('telegram.plan.' + count, () => {
      let n = 0
      while (n < count) {
        const batch = plan(rows.slice(n), undefined, settings)
        assert(batch.count > 0)
        n += batch.count
      }
      assert.equal(n, count)
    })
    await measure('discord.render.' + count, () => {
      let n = 0
      while (n < count) {
        const { batch, body } = render(subscription, { items: posts.slice(n) })
        assert(batch.items.length > 0 && body.embeds.length <= 10)
        n += batch.items.length
      }
      assert.equal(n, count)
    })
  }
  const vault = vaultService(':memory:')
  const url = 'http://localhost/api/v2/vaults/' + '0'.repeat(64) + '/challenge'
  await measure('vault.challenge.memory', async () => {
    const response = await vault.handle(new Request(url, { method: 'POST' }))
    assert.equal(response.status, 200)
    assert((await response.json()).nonce)
  })
  const relay = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: vault.handle })
  try {
    const device = new Device(randomBytes(32), randomBytes(32))
    let revision = 0
    let hash = '0'.repeat(64)
    // Keep the three warm-ups and timed writes within the relay's normal limits.
    await measure(
      'private.vault.roundtrip.loopback',
      async () => {
        const data = { name: 'Local sample', generation: revision + 1 }
        const snapshot = device.snapshot(data, revision + 1, hash)
        const written = await device.request(relay.url.origin, 'PUT', revision, snapshot)
        assert.equal(written.status, 204)
        const response = await device.request(relay.url.origin, 'GET', revision)
        assert.equal(response.status, 200)
        const received = await response.json()
        assert.deepEqual(device.read(received, revision, hash), data)
        hash = fingerprint(JSON.stringify(received))
        revision++
      },
      20
    )
  } finally {
    await relay.stop(true)
    vault.db.close()
  }
  await Bun.write(output, JSON.stringify({ results }, null, 2))
} else throw Error('Use the skill runner')
