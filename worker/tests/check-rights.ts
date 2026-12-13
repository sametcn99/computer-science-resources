import { expect } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { rules } from '../rss/rules'
import { parseFeed } from '../rss/feeds'
import { redistribute, compilePolicy, policyVersion } from '../../shared/rss/rights'
import { store } from '../../telegram/store'
import { initial, type Article } from '../../shared/connections'

const root = mkdtempSync(tmpdir() + '/csbuddy-rights-')
Bun.env.CSBUDDY_STORAGE = root
Bun.env.WEBHOOK_STORAGE = root + '/connections'
Bun.env.CSBUDDY_EPHEMERAL = '1'
Bun.env.CSBUDDY_DEMO = '1'
delete Bun.env.CONFIG_KEY_FILE
const { current } = await import('../../shared/rss/publication')
const { openStore, publish } = await import('../rss/store')
const { selection, impact } = await import('../rss/remove')
const {
  db: hooks,
  box,
  encrypt,
  queue,
  activate,
  reconcileRights,
  recent
} = await import('../../webhooks/store')
const { GET: events } = await import('../../web/app/api/v1/rss/events/route')
const { publicFeed } = await import('../../connections/public-feed')
const { searchFeed } = await import('../../web/app/rss/query')
const now = Date.now()
const date = new Date(now - 60000).toISOString()
const feed = 'https://journal.example.org/rss'
const row = {
  name: 'Publisher',
  url: 'https://journal.example.org/',
  feedUrl: feed,
  topic: 'Blogs'
}
const remove = selection(['--article', 'https://journal.example.org/a/?utm_source=source#one'])
expect(remove.apply).toBeFalse()
expect(() => selection(['--publisher', 'example.org', '--article', row.url])).toThrow()
expect(() => selection(['--publisher', '*.example.org'])).toThrow()
expect(() => selection(['--article', row.url + '?token=abc'])).toThrow()
const url = row.url + 'a'
const entry =
  '<title>Quasar</title><link>' +
  url +
  '</link><description>Visible excerpt</description><pubDate>' +
  date +
  '</pubDate>'
const rss = (name: string) =>
  parseFeed('<rss><channel><item>' + entry + name + '</item></channel></rss>', new URL(feed))[0]
const a = rss('<author>editor@example.org (Ada)</author>')
expect(a.author).toBe('Ada')
expect(rss('<dc:creator>Ada</dc:creator>').author).toBe('Ada')
expect(rss('<author>editor@example.org</author>').author).toBeUndefined()
const atom = parseFeed(
  '<feed><entry><title>A</title><link href="' +
    url +
    '"/><author><name>Ada</name><email>private@example.org</email></author><updated>' +
    date +
    '</updated></entry></feed>',
  new URL(feed)
)[0]
expect(atom.author).toBe('Ada')
const b = { ...a, title: 'Other', url: row.url + 'b' }
const c = { ...a, title: 'Keep', url: 'https://elsewhere.example.org/c' }
const other = {
  ...row,
  url: 'https://elsewhere.example.org/',
  feedUrl: 'https://elsewhere.example.org/feed'
}
const rows = [row, other]
const telegram = store(':memory:', 'test')
let db = openStore(root, rows, now)
const origin = 'https://test.example.org'
const original = globalThis.fetch
try {
  telegram.ingest(db)
  const id = 'fixture'
  const config = { ...initial, name: 'Removal test', url: 'https://example.org/hook', backfill: 0 }
  hooks.run("INSERT INTO connections(id,config,status) VALUES(?,?,'pending')", [
    id,
    encrypt(id, config)
  ])
  activate(id, config)
  const seed = (posts: unknown[]) => {
    db.run('UPDATE feeds SET posts=? WHERE url=?', [JSON.stringify(posts), feed])
    db.run('UPDATE feeds SET posts=? WHERE url=?', [JSON.stringify([c]), other.feedUrl])
    publish(db, now)
  }
  seed([a, b])
  const old = current(db)
  expect(old.count).toBe(3)
  expect(recent(config, 3).every((p) => p.summary === 'Visible excerpt')).toBeTrue()
  const posts: Article[] = old.initial.map((p) => ({ ...p, discoveredAt: date }))
  const post = posts.find((p) => p.url === url)!
  expect(redistribute(post).summary).toBe(a.summary)
  mkdirSync(root + '/private')
  const privateFeed = publicFeed(root + '/private', origin)
  globalThis.fetch = (async (input: string) => {
    if (input.endsWith('/rss/posts.json'))
      return Response.json(current(db).initial.map(redistribute))
    return events(new Request(input))
  }) as unknown as typeof fetch
  await privateFeed.refresh()
  expect(privateFeed.posts()).toHaveLength(3)
  telegram.ingest(db)
  expect(telegram.pending(10)).toHaveLength(3)
  queue(id, config, posts)
  queue(id, config, [post])
  for (const p of posts) {
    const key = box.mac('item', id, p.url)
    hooks.run('INSERT INTO items(connection,url,article,created,expires) VALUES(?,?,?,?,?)', [
      id,
      key,
      box.encrypt(id, 'article', key, p),
      now,
      p.expiresAt!
    ])
  }
  const checkBody = () => {
    const deliveries = hooks
      .query<{ id: string; body: string }, []>('SELECT id,body FROM deliveries')
      .all()
    expect(deliveries).toHaveLength(1)
    return box.decrypt<{ body: string; posts: Article[] }>(
      id,
      'delivery',
      deliveries[0].id,
      deliveries[0].body
    )
  }
  seed([b])
  expect(impact(db, remove.removal).events).toBe(1)
  expect(current(db).previous).toBe(old.version)
  const before = policyVersion(db)
  db.close()
  db = openStore(root, rows, now, undefined, remove.removal)
  expect(policyVersion(db)).not.toBe(before)
  expect(current(db).previous).toBeUndefined()
  expect(impact(db, remove.removal).distinctURLs).toBe(0)
  expect(db.query("SELECT 1 FROM terms WHERE terms MATCH 'Quasar'").get()).toBeNull()
  expect(db.query('SELECT payload FROM rss_events WHERE url=?').get(url)).toBeNull()
  expect(
    JSON.stringify(await events(new Request(origin + '?policy=initial')).json())
  ).not.toContain(url)
  seed([a, b])
  expect(impact(db, remove.removal).distinctURLs).toBe(0)
  telegram.reconcile(db)
  reconcileRights()
  await privateFeed.refresh()
  expect(privateFeed.posts().map((p) => p.url)).not.toContain(url)
  expect(telegram.pending(10)).toHaveLength(2)
  expect(checkBody().posts).toHaveLength(2)
  expect(checkBody().body).not.toContain('Quasar')
  expect(hooks.query('SELECT count(*) FROM items').values()).toEqual([[2]])
  const host = new URL(row.url).hostname
  rules.policy.publishers.push({ hosts: [host], mode: 'web-only', maxExcerptLength: 7 })
  publish(db, now)
  telegram.reconcile(db)
  reconcileRights()
  expect(current(db).initial.find((p) => p.url === b.url)?.summary).toBe('Visible')
  expect(
    (await searchFeed(new URLSearchParams()).json()).rows.find((p: Article) => p.url === b.url)
      .summary
  ).toBe('')
  expect(
    (await searchFeed(new URLSearchParams(), 24, true).json()).rows.find(
      (p: Article) => p.url === b.url
    ).summary
  ).toBe('Visible')
  const gzip = db
    .query<{ gzip: Uint8Array<ArrayBuffer> }, []>('SELECT gzip FROM publications')
    .get()!.gzip
  expect(
    JSON.parse(new TextDecoder().decode(Bun.gunzipSync(gzip))).find((p: Article) => p.url === b.url)
      .summary
  ).toBe('')
  expect(checkBody().posts.find((p) => p.url === b.url)?.summary).toBe('')
  expect(checkBody().posts.find((p) => p.url === c.url)?.summary).toBe('Visible excerpt')
  expect(
    telegram
      .pending(10)
      .map((item) => JSON.parse(item.payload))
      .find((p) => p.url === b.url).summary
  ).toBe('')
  const restrict = compilePolicy({
    ...rules.policy,
    removals: [],
    publishers: [{ hosts: [host], mode: 'links-only' }]
  })
  expect(restrict.apply(post)?.summary).toBe('')
  expect(restrict.apply({ ...post, kind: 'resource' })?.summary).toBe(a.summary)
  rules.policy.publishers.length = 0
  rules.policy.defaultMode = 'web-only'
  publish(db, now)
  expect(current(db).initial.find((p) => p.url === c.url)?.webOnly).toBeTrue()
  db.run("UPDATE feeds SET etag='cached',modified='yesterday'")
  rules.policy.defaultMode = 'excerpts'
  publish(db, now)
  expect(current(db).initial.find((p) => p.url === c.url)?.webOnly).toBeUndefined()
  expect(
    db.query('SELECT 1 FROM feeds WHERE etag IS NOT NULL OR modified IS NOT NULL').get()
  ).toBeNull()
  const publisher = selection(['--publisher', host, '--apply'])
  expect(publisher.apply).toBeTrue()
  db.close()
  db = openStore(root, rows, now, undefined, publisher.removal)
  telegram.reconcile(db)
  reconcileRights()
  expect(checkBody().posts.map((p) => p.url)).toEqual([c.url])
  expect(telegram.pending(10)).toHaveLength(1)
  expect(current(db).initial.map((p) => p.url)).toEqual([c.url])
  expect(db.query('SELECT url FROM feeds').values()).toEqual([[other.feedUrl]])
  expect(db.query('PRAGMA foreign_key_check').get()).toBeNull()
  console.log(
    'Verified bylines, reader and export policies, permanent suppression, stale cursors, Private refresh, Telegram and encrypted webhook queue cleanup.'
  )
} finally {
  globalThis.fetch = original
  db.close()
  hooks.close()
  telegram.db.close()
  rmSync(root, { recursive: true, force: true })
}
