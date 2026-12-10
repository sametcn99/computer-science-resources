import { migrateRSS } from './migrate-rss'
import { Database } from 'bun:sqlite'
import { buildSeed } from './build-rss'
import { readSeed } from './rss-sources'
import { expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { openStore, poll, publish, intervalFor, retryDelay } from './rss-store'
import { HttpError } from './download'
import { fixture } from './rss-fixture'
import type { FeedPosts } from './rss'

const root = mkdtempSync(tmpdir() + '/csbuddy-rss-')
const dir = root + '/public'
const now = Date.now()
const manifest = () => Bun.file(dir + '/current.json').json()
let db = await fixture(root, now)
try {
  // Copy an uncheckpointed WAL and prove a second startup leaves the target intact.
  const migrated = root + '/destination'
  migrateRSS(root, migrated)
  const copy = new Database(migrated + '/rss.sqlite')
  expect(copy.query('SELECT sum(json_array_length(posts)) n FROM feeds').get()).toEqual({ n: 100 })
  copy.run('UPDATE feeds SET failures=4')
  copy.close()
  migrateRSS(root, migrated)
  const reopened = new Database(migrated + '/rss.sqlite', { readonly: true })
  expect(reopened.query('SELECT min(failures) n FROM feeds').get()).toEqual({ n: 4 })
  reopened.close()
  const seed = await manifest()
  expect(seed.count).toBe(100)
  expect(seed.initial.length).toBe(24)
  expect((await Bun.file(dir + '/' + seed.version + '/posts.json').json()).length).toBe(seed.count)
  const ready = db
    .query<{ url: string; posts: string }, []>('SELECT url,posts FROM feeds ORDER BY url LIMIT 1')
    .get()!
  const items: FeedPosts = JSON.parse(ready.posts)
  const validators = { etag: '"v1"', modified: null }
  db.run('UPDATE feeds SET due=?', [now + 1])
  db.run('UPDATE sources SET discovery=?', [now + 1])
  const due = () => db.run('UPDATE feeds SET due=? WHERE url=?', [now, ready.url])
  const state = () =>
    db
      .query<{ failures: number; due: number; posts: string }, [string]>(
        'SELECT * FROM feeds WHERE url=?'
      )
      .get(ready.url)!
  expect((await poll(db, 2, now)).checked).toBe(0)
  due()
  const latest = [{ ...items[0], published: new Date(now).toISOString(), title: 'Worker update' }]
  const result = await poll(db, 2, now, async () => ({ posts: latest, validators }))
  expect(result.changed).toBe(true)
  publish(db, dir)
  const next = await manifest()
  expect(next.version).not.toBe(seed.version)
  expect(next.initial.some((item: { title: string }) => item.title === 'Worker update')).toBe(true)
  const path = dir + '/' + next.version + '/posts.json'
  expect(new TextDecoder().decode(Bun.gunzipSync(await Bun.file(path + '.gz').bytes()))).toBe(
    await Bun.file(path).text()
  )
  due()
  const hit = await poll(db, 2, now, async (url, prior) => {
    expect(url).toBe(ready.url)
    expect(prior?.etag).toBe(validators.etag)
    return { posts: undefined, validators }
  })
  expect(hit.unchanged).toBe(1)
  expect(hit.changed).toBe(false)
  due()
  await poll(db, 2, now, async () => {
    throw new HttpError(429, '7200')
  })
  expect(state().failures).toBe(1)
  expect(state().due).toBe(now + 7200000)
  expect(JSON.parse(state().posts)).toEqual(latest)
  expect(retryDelay(Error(), 8, now)).toBe(86400000)
  expect(intervalFor([...latest, ...latest], now)).toBe(600000)
  const pathSeed = root + '/seed.sqlite'
  const rows = db.rows
  const sample = [rows[0], rows[5], rows[6]]
  const offline = await buildSeed(pathSeed, sample, 0)
  expect(offline).toEqual({ sources: 3, mapped: 0, feeds: 0, checked: 0 })
  const link = 'https://example.org/new-feed'
  const found = await buildSeed(pathSeed, sample, 2, async (url) =>
    url === rows[6].url ? undefined : { link, posts: items, validators }
  )
  expect(found).toEqual({ sources: 3, mapped: 2, feeds: 1, checked: 3 })
  const cached = await buildSeed(pathSeed, sample.slice(0, 2), 2, async () => {
    throw Error('Unexpected rediscovery')
  })
  expect(cached).toEqual({ sources: 2, mapped: 2, feeds: 1, checked: 0 })
  await buildSeed(pathSeed, rows, 0)
  const rebuilt = readSeed(pathSeed)
  expect(rebuilt.rows.map((r) => r.url)).toEqual(rows.map((r) => r.url))
  db.close()
  db = openStore(root, rebuilt, now)
  expect(db.query('SELECT feed FROM sources WHERE url=?').get(rows[0].url)).toEqual({
    feed: ready.url
  })
  expect(db.query('SELECT feed FROM sources WHERE url=?').get(rows[5].url)).toEqual({ feed: link })
  db.run('UPDATE feeds SET due=? WHERE url=?', [now + 1, link])
  expect(await manifest()).toEqual(next)
  expect(state().failures).toBe(1)
  due()
  await poll(db, 2, now, async () => ({ posts: latest, validators }))
  expect(state().failures).toBe(0)
  const source = db
    .query<{ url: string }, []>('SELECT url FROM sources WHERE feed IS NULL LIMIT 1')
    .get()!
  db.run('UPDATE sources SET discovery=? WHERE url=?', [now, source.url])
  const discovery = await poll(db, 2, now, undefined, async () => ({
    link: ready.url,
    posts: items,
    validators
  }))
  expect(discovery.discovery).toBe(1)
  expect(db.query('SELECT feed FROM sources WHERE url=?').get(source.url)).toEqual({
    feed: ready.url
  })
  console.log(
    'Verified RSS bootstrap, conditional fetch, backoff, persistence, discovery and publication.'
  )
} finally {
  db.close()
  rmSync(root, { recursive: true, force: true })
}
