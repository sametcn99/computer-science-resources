import { retryDelay } from '../retry'
import { hackerNews } from '../rss/hacker-news'
import { current } from '../../shared/rss/publication'
import { expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { openStore, poll, publish, intervalFor, retention } from '../rss/store'
import { HttpError } from '../download'
import { fixture } from './rss-fixture'
import type { FeedPosts } from '../rss/feeds'

const root = mkdtempSync(tmpdir() + '/csbuddy-rss-')
const now = Date.now()
const manifest = () => current(db)
let db = await fixture(root, now)
try {
  const initial = await manifest()
  expect(initial.count).toBe(100)
  expect(initial.initial.length).toBe(24)
  expect(db.query('SELECT count(*) n FROM positions').get()).toEqual({ n: initial.count })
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
  publish(db)
  const next = await manifest()
  expect(next.version).not.toBe(initial.version)
  expect(next.initial.some((item: { title: string }) => item.title === 'Worker update')).toBe(true)
  const gzip = db
    .query<{ gzip: Uint8Array<ArrayBuffer> }, [string]>(
      'SELECT gzip FROM publications WHERE version=?'
    )
    .get(next.version)!.gzip
  expect(Bun.SHA256.hash(Bun.gunzipSync(gzip), 'hex')).toBe(next.version)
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
  const rows = db.rows
  const comments = 'https://news.ycombinator.com/newcomments'
  expect(rows.some((row) => row.url === comments)).toBe(false)
  expect(hackerNews.has(comments)).toBe(false)
  expect(rows.filter((row) => row.topic === 'Hacker News').length).toBe(5)
  const pending = db
    .query('SELECT url,discovery FROM sources WHERE feed IS NULL ORDER BY url')
    .all()
  expect(pending.length).toBeGreaterThan(0)
  db.close()
  db = openStore(root, rows, now)
  expect(
    db.query('SELECT url,discovery FROM sources WHERE feed IS NULL ORDER BY url').all()
  ).toEqual(pending)
  for (const [url, feed] of hackerNews)
    expect(db.query('SELECT feed FROM sources WHERE url=?').get(url)).toEqual({ feed })
  expect(db.query('SELECT feed FROM sources WHERE url=?').get(rows[0].url)).toEqual({
    feed: ready.url
  })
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
  const commentFeed = 'https://hnrss.org/newcomments'
  const fakeComment = {
    ...items[0],
    title: 'Commentfixture',
    url: 'https://news.ycombinator.com/item?id=1'
  }
  db.run('INSERT INTO feeds(url,posts,due) VALUES(?,?,?)', [
    commentFeed,
    JSON.stringify([fakeComment]),
    now
  ])
  db.run('INSERT INTO sources VALUES(?,?,?)', [comments, commentFeed, now])
  db.rows = [...rows, { name: 'Comments', topic: 'Hacker News', url: comments }]
  publish(db)
  const withComment = current(db)
  expect(db.query("SELECT count(*) n FROM terms WHERE terms MATCH 'Commentfixture'").get()).toEqual(
    { n: 1 }
  )
  db.close()
  db = openStore(root, rows, now)
  expect(current(db).count).toBe(withComment.count - 1)
  expect(current(db).previous).toBeUndefined()
  expect(db.query('SELECT 1 FROM publications WHERE version=?').get(withComment.version)).toBeNull()
  expect(db.query('SELECT 1 FROM feeds WHERE url=?').get(commentFeed)).toBeNull()
  expect(db.query("SELECT 1 FROM terms WHERE terms MATCH 'Commentfixture'").get()).toBeNull()
  expect(db.query('SELECT 1 FROM articles WHERE source=?').get(comments)).toBeNull()
  const retentionRoot = root + '/retention'
  const sourceUrl = 'https://example.org/'
  const feedUrl = 'https://example.org/feed'
  const retentionRows = [{ url: sourceUrl, name: 'Fixture', topic: 'Research' }]
  const expired = {
    title: 'Too old',
    url: sourceUrl + 'past',
    published: new Date(now - retention - 1).toISOString(),
    summary: ''
  }
  const boundary = {
    ...expired,
    title: 'Expiringsoon',
    url: sourceUrl + 'boundary',
    published: new Date(now - retention).toISOString()
  }
  const recent = {
    ...expired,
    title: 'Current',
    url: sourceUrl + 'current',
    published: new Date(now).toISOString()
  }
  const undated = { ...expired, url: sourceUrl + 'undated', published: null }
  const store = openStore(retentionRoot, retentionRows, now)
  const cache = () =>
    JSON.parse(store.query<{ posts: string }, []>('SELECT posts FROM feeds').get()!.posts)
  try {
    await poll(store, 1, now, undefined, async () => ({
      link: feedUrl,
      posts: [recent, boundary, expired, undated],
      validators
    }))
    expect(cache()).toEqual([recent, boundary])
    publish(store, now)
    const historical = current(store)
    expect(historical.count).toBe(2)
    expect(store.expiresAt).toBe(now + 1)
    store.run('UPDATE feeds SET due=?', [now])
    await poll(store, 1, now, async () => ({ posts: [recent, expired, undated], validators }))
    expect(cache()).toEqual([recent])
    publish(store, now)
    const active = current(store)
    expect(active.previous).toBe(historical.version)
    expect(store.expiresAt).toBe(now + 1)
    // No network changes are needed for the old publication or its search row to expire.
    publish(store, now + 1)
    expect(current(store)).toEqual({ ...active, previous: undefined })
    expect(store.query('SELECT version FROM publications').values()).toEqual([[active.version]])
    expect(store.query("SELECT 1 FROM terms WHERE terms MATCH 'Expiringsoon'").get()).toBeNull()

    // Exercise cleanup of old data already present in a persisted feed.
    store.run('UPDATE feeds SET posts=?', [JSON.stringify([recent, expired, undated])])
  } finally {
    store.close()
  }
  const restarted = openStore(retentionRoot, retentionRows, now + 2)
  try {
    expect(restarted.query('SELECT posts FROM feeds').values()).toEqual([
      [JSON.stringify([recent])]
    ])
    const currentVersion = current(restarted)
    expect(currentVersion.count).toBe(1)
    const { gzip: archive } = restarted
      .query<{ gzip: Uint8Array<ArrayBuffer> }, []>('SELECT gzip FROM publications')
      .get()!
    expect(JSON.parse(new TextDecoder().decode(Bun.gunzipSync(archive)))).toEqual(
      currentVersion.initial
    )
    expect(restarted.expiresAt).toBe(now + retention + 1)
    publish(restarted, now + retention + 1)
    expect(current(restarted).version).toBe('empty')
    for (const name of ['publications', 'positions', 'articles', 'terms'])
      expect(restarted.query('SELECT count(*) FROM ' + name).values()).toEqual([[0]])
    expect(restarted.query('SELECT posts FROM feeds').values()).toEqual([['[]']])
    expect(restarted.expiresAt).toBe(Infinity)
    expect(restarted.query('PRAGMA foreign_key_check').get()).toBeNull()
  } finally {
    restarted.close()
  }
  console.log(
    'Verified RSS discovery, conditional refresh, persistence, publication and 30-day retention.'
  )
} finally {
  db.close()
  rmSync(root, { recursive: true, force: true })
}
