import type { Post } from '../../shared/rss/posts'
import { identify } from '../rss/permalinks'
import { seedJobs } from '../metadata/schedule'
import { refreshSites } from '../metadata/sites'
import { retryDelay } from '../retry'
import { rules } from '../rss/rules'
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
    .query<{ url: string; posts: string }, []>(
      "SELECT url,posts FROM feeds WHERE url='https://example.org/feed/0'"
    )
    .get()!
  const items: FeedPosts = JSON.parse(ready.posts)
  const validators = { etag: '"v1"', modified: null }
  db.run('UPDATE feeds SET due=?', [now + 1])
  db.run('UPDATE sources SET discovery=? WHERE feed IS NULL', [now + 1])
  const due = () => db.run('UPDATE feeds SET due=? WHERE url=?', [now, ready.url])
  const state = () =>
    db
      .query<{ failures: number; due: number; posts: string }, [string]>(
        'SELECT * FROM feeds WHERE url=?'
      )
      .get(ready.url)!
  expect((await poll(db, 2, now)).checked).toBe(0)
  const insert = db.query("INSERT INTO feeds(url,posts,due) VALUES(?,'[]',?)")
  for (let i = 0; i < 101; i++) insert.run('https://batch.example/' + i, now - 1)
  insert.run('https://independent.example/rss', now)
  const visited: string[] = []
  const mixed = await poll(db, 2, now, async (url) => {
    visited.push(url)
    return { posts: [], validators }
  })
  expect(mixed.backlog).toBeTrue()
  expect(visited).toHaveLength(9)
  expect(visited).toContain('https://independent.example/rss')
  expect((await poll(db, 2, now, async () => ({ posts: [], validators }))).checked).toBe(8)
  db.run(
    "DELETE FROM feeds WHERE url LIKE 'https://batch.example/%' OR url='https://independent.example/rss'"
  )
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
  const snapshot = db
    .query<{ payload: string }, []>(
      'SELECT a.payload FROM positions p JOIN articles a ON a.id=p.article WHERE p.slot=(SELECT max(slot) FROM publications) ORDER BY p.id'
    )
    .all()
    .map((row) => JSON.parse(row.payload))
  expect(Bun.SHA256.hash(JSON.stringify(snapshot), 'hex')).toBe(next.version)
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
  expect(rows.some((row) => row.topic === 'Open Courseware')).toBe(true)
  expect(rows.find((row) => row.url === 'https://openai.com/news/')?.feedUrl).toBe(
    'https://openai.com/news/rss.xml'
  )
  const comments = 'https://news.ycombinator.com/newcomments'
  expect(rows.some((row) => row.url === comments)).toBe(false)
  expect(rules.pins.has(comments)).toBe(false)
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
  for (const { url, feedUrl: feed } of rules.pins.values())
    expect(db.query('SELECT feed FROM sources WHERE url=?').get(url)).toEqual({ feed })
  expect(
    db.query('SELECT feed FROM sources WHERE url=?').get(rows.find((row) => !row.feedUrl)!.url)
  ).toEqual({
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
  // A catalog pin must replace even a healthy, previously discovered feed on a persistent volume.
  const pinRoot = root + '/pins'
  const course = { name: 'Course', url: 'https://example.org/course', topic: 'Open Courseware' }
  const pinned = { ...course, feedUrl: 'https://example.org/course/rss.xml' }
  const old = openStore(pinRoot, [course], now)
  await poll(old, 1, now, undefined, async () => ({ link: ready.url, posts: latest, validators }))
  old.close()
  const upgraded = openStore(pinRoot, [pinned], now)
  expect(upgraded.query('SELECT url,due FROM feeds').values()).toEqual([[pinned.feedUrl, 0]])
  const pinnedPoll = await poll(upgraded, 1, now, async () => ({ posts: latest, validators }))
  expect(pinnedPoll.discovery).toBe(0)
  publish(upgraded, now)
  expect(current(upgraded).initial[0].source).toEqual(course)
  upgraded.close()
  const same = openStore(pinRoot, [pinned], now)
  expect((await poll(same, 1, now)).checked).toBe(0)
  same.close()
  const unpinned = openStore(pinRoot, [course], now)
  expect(unpinned.query('SELECT feed,discovery FROM sources').values()).toEqual([[null, now]])
  unpinned.close()
  // Pinning a previously discovered broad feed must force a fresh, scoped download.
  const wired = { ...course, url: 'https://www.wired.com/' }
  const wiredPin = { ...wired, feedUrl: wired.url + 'feed/rss' }
  const broad = openStore(root + '/broad', [wired], now)
  await poll(broad, 1, now, undefined, async () => ({
    link: wiredPin.feedUrl,
    posts: latest,
    validators
  }))
  broad.close()
  const scoped = openStore(root + '/broad', [wiredPin], now)
  expect(scoped.query('SELECT posts,etag,due FROM feeds').values()).toEqual([['[]', null, 0]])
  scoped.close()

  const index = 'https://iceberg.apache.org/blog/'
  const devops = {
    ...course,
    url: 'https://devops-daily.com/games/sql-terminal-simulator',
    feedUrl: 'https://devops-daily.com/rss'
  }
  const archive = { ...course, url: index, feedUrl: index }
  const legacy = openStore(root + '/dates', [archive, devops], now)
  const release = { ...latest[0], url: index + 'release/' }
  legacy.run('UPDATE feeds SET posts=? WHERE url=?', [JSON.stringify([release]), index])
  legacy.run('UPDATE feeds SET posts=? WHERE url=?', [JSON.stringify(latest), devops.feedUrl])
  publish(legacy, now)
  const sequence = legacy.query('SELECT sequence FROM rss_events WHERE url=?').get(release.url)
  const original = new Date(now - 86400000).toISOString()
  legacy.run('UPDATE feeds SET posts=? WHERE url=?', [
    JSON.stringify([{ ...release, published: original }]),
    index
  ])
  publish(legacy, now)
  expect(current(legacy).initial.find((p) => p.url === release.url)?.published).toBe(original)
  expect(legacy.query('SELECT sequence FROM rss_events WHERE url=?').get(release.url)).toEqual(
    sequence
  )
  const stable = current(legacy)
  expect(stable.initial.some((p) => p.source.name === 'DevOps Daily')).toBeTrue()
  publish(legacy, now)
  expect(current(legacy)).toEqual(stable)
  legacy.close()

  const rosetta = {
    ...course,
    url: 'https://rosettacode.org/',
    feedUrl: 'https://rosettacode.org/feed'
  }
  const task = rosetta.url + 'wiki/Task'
  const revision: Post = { ...latest[0], url: task + '?diff=2&oldid=1', source: rosetta }
  const changes = openStore(root + '/revisions', [rosetta], now)
  identify(changes, [revision], now)
  changes.run('INSERT INTO rss_events(url,payload,discovered) VALUES(?,?,?)', [
    revision.url,
    JSON.stringify(revision),
    now
  ])
  changes.run('UPDATE feeds SET posts=?', [JSON.stringify([{ ...latest[0], url: revision.url }])])
  changes.close()
  for (let i = 0; i < 2; i++) {
    const tasks = openStore(root + '/revisions', [rosetta], now)
    expect(current(tasks).initial[0]).toMatchObject({ url: task, articleId: revision.articleId })
    expect(tasks.query('SELECT sequence,url FROM rss_events').values()).toEqual([[1, task]])
    tasks.close()
  }

  const queueRoot = root + '/discovery'
  const queueRows = ['a.org/1', 'a.org/2', 'b.org/1', 'c.org/1'].map((path) => ({
    url: 'https://' + path,
    name: path,
    addedAt: '2026-05-16T21:47:34Z',
    topic: 'Practice'
  }))
  const queue = openStore(queueRoot, queueRows, now)
  const seen: string[] = []
  const miss = async (url: string) => {
    seen.push(url)
    return undefined
  }
  const batch = await poll(queue, 2, now, undefined, miss)
  expect(batch.discovery).toBe(3)
  expect(batch.backlog).toBeTrue()
  expect(new Set(seen.map((url) => new URL(url).hostname)).size).toBe(3)
  expect((await poll(queue, 2, now, undefined, miss)).discovery).toBe(1)
  expect((await poll(queue, 2, now + 1, undefined, miss)).discovery).toBe(0)
  queue.close()
  const retry = openStore(queueRoot, queueRows, now + 2)
  const retryAt = now + 6 * 3600000
  const limited = await poll(retry, 2, retryAt, undefined, async () => {
    throw new HttpError(429, '7200')
  })
  expect(limited.discoveryErrors).toBe(3)
  expect(
    retry.query('SELECT count(*) FROM sources WHERE discovery=?').values(retryAt + 7200000)
  ).toEqual([[4]])
  const throttled = seedJobs(retry, queueRows, now)
  retry.run("UPDATE jobs SET due=? WHERE kind='favicon'", [retryAt])
  await refreshSites(retry, throttled, undefined, 1, async (url) => ({
    url,
    bytes: new TextEncoder().encode('<head><title>Course preview</title></head>'),
    validators,
    unchanged: false,
    linkHeader: '</rss.xml>; rel=alternate; type="application/rss+xml"'
  }))
  expect((await poll(retry, 2, retryAt + 1, undefined, miss)).discovery).toBe(0)
  retry.close()

  // A preview can identify an existing feed without downloading the page or feed again.
  const publisher = {
    ...course,
    url: 'https://example.org/',
    feedUrl: 'https://example.org/rss.xml'
  }
  const shared = openStore(root + '/shared', [course, publisher], now)
  shared.run('UPDATE sources SET discovery=? WHERE feed IS NULL', [now + 86400000])
  await poll(shared, 1, now, async () => ({ posts: latest, validators }))
  const jobs = seedJobs(shared, [{ ...course, addedAt: '2026-05-16T21:47:34Z' }], now)
  shared.run("UPDATE jobs SET due=? WHERE kind='favicon'", [now + 86400000])
  const preview = await refreshSites(shared, jobs, undefined, 1, async (url) => ({
    url,
    bytes: new TextEncoder().encode('<head><title>Example course</title></head>'),
    validators,
    unchanged: false,
    linkHeader: '</rss.xml>; rel=alternate; type="application/rss+xml"'
  }))
  expect(preview.attempts).toBe(1)
  expect(preview.failures).toBe(0)
  const reused = await poll(shared, 1, now + 1)
  expect(reused.mapped).toBe(1)
  expect(
    shared.query('SELECT count(*) FROM sources WHERE feed=?').values(publisher.feedUrl)
  ).toEqual([[2]])
  expect(shared.query('SELECT count(*) FROM rss_discovery').values()).toEqual([[0]])
  shared.close()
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
    published: new Date(now - retention + 1).toISOString()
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
    expect(restarted.expiresAt).toBe(now + retention)
    publish(restarted, now + retention)
    expect(current(restarted).version).toBe('empty')
    for (const name of ['publications', 'positions', 'articles', 'terms', 'rss_events'])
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
