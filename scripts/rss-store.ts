import { hackerNews } from './hacker-news'
import { buildFeed } from '../app/search-db/feed'
import { openRuntime } from './runtime'
import { current } from '../app/rss/publication'
import { collectPosts, type Source as CatalogSource } from '../app/rss/posts'
import { jobsByHost, singleHost } from './rss-sources'
import { pageSize } from '../app/shared'
import type { Publication } from '../app/rss/publication'
import { discoverFeed, fetchFeed, type FeedPosts } from './rss'
import { HttpError, type Validators } from './download'

const minute = 60_000
const day = 1440 * minute
const week = 7 * day
type Feed = Validators & { url: string; failures: number; interval: number }
type Source = { url: string; feed: string | null }
export function intervalFor(posts: FeedPosts, now: number) {
  const dates = posts.flatMap((p) => (p.published ? [Date.parse(p.published)] : []))
  if (!dates.length) return 180 * minute
  const age = now - dates[0]
  const gap = dates.length > 1 ? (dates[0] - dates.at(-1)!) / (dates.length - 1) : day
  const cadence = Math.max(gap, age)
  return (
    (cadence < 60 * minute
      ? 10
      : cadence < 12 * 60 * minute
        ? 30
        : cadence < 2 * day
          ? 60
          : cadence < week
            ? 180
            : cadence < 30 * day
              ? 720
              : 1440) * minute
  )
}

export function retryDelay(error: unknown, failures: number, now: number) {
  const backoff = [15, 30, 60, 180, 360, 1440][Math.min(failures, 5)] * minute
  if (!(error instanceof HttpError) || !error.retryAfter) return backoff
  const raw = error.retryAfter
  const delay = /^\d+$/.test(raw) ? Number(raw) * 1000 : Date.parse(raw) - now
  return Number.isFinite(delay) ? Math.max(backoff, delay) : backoff
}

export function openStore(root: string, rows: CatalogSource[], now = Date.now()) {
  if (!rows.length) throw Error('Missing RSS catalog')
  const db = openRuntime(root)
  const store = Object.assign(db, { rows, single: singleHost(rows) })
  db.transaction(() => {
    const active = new Set(rows.map((row) => row.url))
    for (const { url } of db.query<{ url: string }, []>('SELECT url FROM sources').all())
      if (!active.has(url)) db.run('DELETE FROM sources WHERE url=?', [url])
    for (const url of active) {
      const feed = hackerNews.get(url)
      if (feed) db.query("INSERT OR IGNORE INTO feeds(url,posts,due) VALUES(?,'[]',0)").run(feed)
      db.query(`INSERT INTO sources VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET feed=excluded.feed, discovery=excluded.discovery
        WHERE sources.feed IS NULL AND excluded.feed IS NOT NULL`).run(
        url,
        feed ?? null,
        feed ? now + week : now
      )
    }
    db.run('DELETE FROM feeds WHERE NOT EXISTS(SELECT 1 FROM sources WHERE feed=feeds.url)')
    // Never serve removed sources through a previous cursor, compressed export or FTS row.
    if (
      db.query('SELECT 1 FROM articles WHERE source NOT IN (SELECT url FROM sources) LIMIT 1').get()
    ) {
      db.run('DELETE FROM positions; DELETE FROM publications')
    }
    publish(store)
  })()
  return store
}

export function publish(db: ReturnType<typeof openStore>) {
  const links = Object.fromEntries(
    db
      .query<Source, []>('SELECT url,feed FROM sources')
      .all()
      .map((r) => [r.url, r.feed])
  )
  const entries = Object.fromEntries(
    db
      .query<{ url: string; posts: string }, []>(
        'SELECT url,posts FROM feeds ORDER BY (SELECT min(s.url) FROM sources s WHERE s.feed=feeds.url)'
      )
      .all()
      .map((r) => [r.url, JSON.parse(r.posts)])
  )
  const posts = collectPosts(db.rows, links, entries)
  if (!posts.length) {
    if (!current(db).count) db.run('DELETE FROM terms; DELETE FROM articles')
    return
  }
  const full = JSON.stringify(posts)
  const version = Bun.SHA256.hash(full, 'hex')
  const previous = current(db)
  if (previous.version === version) return
  const manifest: Publication = {
    version,
    count: posts.length,
    initial: posts.slice(0, pageSize),
    previous: previous.count ? previous.version : undefined,
    updated: new Date().toISOString()
  }
  const gzip = Bun.gzipSync(full, { level: 6 })
  db.transaction(() => {
    const slot = db
      .query<{ n: number }, []>('SELECT coalesce(max(slot),0)+1 n FROM publications')
      .get()!.n
    db.run('DELETE FROM publications WHERE slot<?', [slot - 1])
    db.run('DELETE FROM positions WHERE slot<?', [slot - 1])
    buildFeed(db, posts, slot)
    const facets = db
      .query(
        'SELECT DISTINCT a.source,a.name FROM positions i JOIN articles a ON a.id=i.article WHERE i.slot=? ORDER BY a.name COLLATE NOCASE'
      )
      .values(slot)
    db.run('INSERT INTO publications VALUES(?,?,?,?,?)', [
      slot,
      version,
      JSON.stringify(manifest),
      gzip,
      JSON.stringify(facets)
    ])
  })()
  console.log('Published RSS', manifest.count, manifest.updated, version)
}

export async function poll(
  db: ReturnType<typeof openStore>,
  concurrency: number,
  now = Date.now(),
  fetcher = fetchFeed,
  discover = discoverFeed
) {
  const feeds = db
    .query<Feed, [number]>(
      'SELECT url,etag,modified,failures,interval FROM feeds WHERE due<=? ORDER BY due LIMIT 100'
    )
    .all(now)
  const sources = db
    .query<Source, [number]>(`SELECT sources.url,feed FROM sources LEFT JOIN feeds ON feed=feeds.url
    WHERE discovery<=? AND (feed IS NULL OR failures>=6) ORDER BY discovery LIMIT 8`)
    .all(now)
  let changed = false,
    failures = 0,
    unchanged = 0
  const { enqueue, run } = jobsByHost()
  for (const feed of feeds)
    enqueue(feed.url, async () => {
      let result: Awaited<ReturnType<typeof fetchFeed>>
      try {
        result = await fetcher(feed.url, feed)
      } catch (error) {
        failures++
        db.run('UPDATE feeds SET failures=failures+1,checked=?,error=?,due=? WHERE url=?', [
          now,
          String(error).slice(0, 250),
          now + retryDelay(error, feed.failures, now),
          feed.url
        ])
        return
      }
      const { posts, validators } = result
      if (!posts) unchanged++
      const interval = posts
        ? intervalFor(posts, now)
        : Math.min(day, Math.ceil(feed.interval * 1.25))
      db.transaction(() => {
        if (posts) {
          const data = JSON.stringify(posts)
          if (
            db.query('UPDATE feeds SET posts=? WHERE url=? AND posts<>?').run(data, feed.url, data)
              .changes
          )
            changed = true
        }
        db.run(
          'UPDATE feeds SET etag=?,modified=?,checked=?,success=?,failures=0,error=NULL,due=?,interval=? WHERE url=?',
          [validators.etag, validators.modified, now, now, now + interval, interval, feed.url]
        )
      })()
    })
  for (const source of sources)
    enqueue(source.url, async () => {
      const found = await discover(source.url, db.single(source.url))
      db.transaction(() => {
        if (found) {
          const { link, posts, validators } = found
          const interval = intervalFor(posts, now)
          db.run(
            `INSERT OR IGNORE INTO feeds(url,posts,etag,modified,due,interval,checked,success) VALUES(?,?,?,?,?,?,?,?)`,
            [
              link,
              JSON.stringify(posts),
              validators.etag,
              validators.modified,
              now + interval,
              interval,
              now,
              now
            ]
          )
          db.run('UPDATE sources SET feed=? WHERE url=?', [link, source.url])
          if (source.feed)
            db.run(
              'DELETE FROM feeds WHERE url=? AND NOT EXISTS(SELECT 1 FROM sources WHERE feed=?)',
              [source.feed, source.feed]
            )
          changed = true
        }
        db.run('UPDATE sources SET discovery=? WHERE url=?', [now + week, source.url])
      })()
    })
  await run(concurrency)
  return { checked: feeds.length, discovery: sources.length, failures, unchanged, changed }
}
