import { refreshSearchPages, studyIndex } from './search-pages'
import { publicationPolicy } from './rights'
import { redistribute, type Removal, activePolicy } from '../../shared/rss/rights'
import { parserPolicy, rules } from './rules'
import { revisionTarget } from './quality'
import { publicationFor } from './publishers'
import type { CatalogSource, Site } from '../catalog'
import { resourceAnnouncements } from './announcements'
import type { Post } from '../../shared/rss/posts'
import { buildFeed, removeUnpublishedArticles } from './search-index'
import { openRuntime } from '../runtime'
import { current } from '../../shared/rss/publication'
import { lifetime } from '../../shared/rss/links'
import { identify } from './permalinks'
import { collectPosts } from './posts'
import { jobsByHost, singleHost } from './hosts'
import { pageSize } from '../../shared/resources'
import type { Publication } from '../../shared/rss/publication'
import { discoverFeed, fetchFeed, type FeedPosts } from './feeds'
import { HttpError, type Validators } from '../download'
import { retryDelay } from '../retry'

const minute = 60_000
const day = 1440 * minute
const week = 7 * day
export const retention = lifetime

function recentPosts(
  db: ReturnType<typeof openRuntime>,
  posts: FeedPosts,
  now: number,
  feed: string,
  policy = activePolicy(db)
) {
  const existing = db.query<{ published: string }, [string]>(
    "SELECT json_extract(payload,'$.published') published FROM rss_events WHERE url=?"
  )
  return posts
    .filter((post) => {
      const previous = existing.get(post.url)
      // A date from an article index supersedes the former site-wide update time.
      if (
        previous &&
        (!rules.adapters.get(feed)?.datedIndex || previous.published < (post.published ?? ''))
      )
        post.published = previous.published
      const date = Date.parse(post.published ?? '')
      return date > now - retention
    })
    .flatMap((post) => policy.apply(post, feed) ?? [])
}
type Feed = Validators & { url: string; failures: number; interval: number }
type Source = { url: string; feed: string | null }
type Candidate = Source & { hints: string | null; misses: number; failures: number }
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

export function openStore(
  root: string,
  rows: CatalogSource[],
  now = Date.now(),
  inventory?: Site[],
  removal?: Removal
) {
  if (!rows.length) throw Error('Missing RSS catalog')
  const db = openRuntime(root)
  const store = Object.assign(db, {
    rows,
    matchStudy: studyIndex(inventory ?? []),
    single: singleHost(rows),
    expiresAt: Infinity,
    announcements: [] as Post[]
  })
  try {
    db.transaction(() => {
      if (removal)
        db.run('INSERT OR IGNORE INTO rss_removals VALUES(?,?)', [removal.kind, removal.target])
      if (inventory) store.announcements = resourceAnnouncements(db, inventory, now, retention)
      db.run(
        'INSERT OR IGNORE INTO rss_events(url,payload,discovered) SELECT url,payload,? FROM articles WHERE url NOT IN (SELECT url FROM rss_events)',
        [now]
      )
      // Retire old revision snapshots once so startup cannot backfill the old
      // URLs as new events after the migration.
      const revisions = new Set<string>()
      // Reuse the delivery sequence when a cached revision becomes a canonical page.
      for (const { url } of db
        .query<{ url: string }, []>(
          "SELECT url FROM rss_events WHERE instr(url,'?')>0 ORDER BY sequence DESC"
        )
        .all()) {
        const parsed = URL.parse(url)
        const task = parsed && revisionTarget(parsed)
        if (!task) continue
        revisions.add(url)
        db.run(
          "UPDATE OR IGNORE rss_events SET url=?,payload=json_set(json_remove(payload,'$.publisherUrl'),'$.url',?) WHERE url=?",
          [task, task, url]
        )
      }
      if (revisions.size) {
        const retired = db
          .query<{ slot: number }, [string]>(`
        SELECT DISTINCT p.slot FROM articles a JOIN positions p ON p.article=a.id
        WHERE a.url IN (SELECT value FROM json_each(?))`)
          .all(JSON.stringify([...revisions]))
        for (const { slot } of retired) {
          db.run('DELETE FROM positions WHERE slot=?', [slot])
          db.run('DELETE FROM publications WHERE slot=?', [slot])
        }
        if (retired.length) removeUnpublishedArticles(db)
      }
      identify(db, [], now, true)
      const active = new Set(rows.map((row) => row.url))
      for (const { url } of db.query<{ url: string }, []>('SELECT url FROM sources').all())
        if (!active.has(url)) db.run('DELETE FROM sources WHERE url=?', [url])
      // Detach cached mappings too, otherwise a different source inherits the same posts.
      for (const { url } of db.query<{ url: string }, []>('SELECT url FROM feeds').all()) {
        if (rules.blocked(url))
          db.run('UPDATE sources SET feed=NULL, discovery=? WHERE feed=?', [now, url])
      }
      // Pinned feeds use the normal refresh and retry queues, never HTML rediscovery.
      // Mark them so removing a pin returns the page to discovery on the next startup.
      const pinned = Number.MAX_SAFE_INTEGER
      for (const { url, feedUrl: feed } of rows) {
        if (feed) db.query("INSERT OR IGNORE INTO feeds(url,posts,due) VALUES(?,'[]',0)").run(feed)
        // A formerly discovered broad feed may return 304 for its unfiltered cache.
        if (feed)
          db.run(
            "UPDATE feeds SET posts='[]',etag=NULL,modified=NULL,due=0 WHERE url=? AND posts<>'[]' AND EXISTS(SELECT 1 FROM sources WHERE url=? AND feed=? AND discovery<>?)",
            [feed, url, feed, pinned]
          )
        db.query(`INSERT INTO sources VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET feed=excluded.feed, discovery=excluded.discovery
        WHERE (excluded.feed IS NOT NULL AND (sources.feed IS NOT excluded.feed OR sources.discovery<>?))
           OR (excluded.feed IS NULL AND sources.discovery=?)`).run(
          url,
          feed ?? null,
          feed ? pinned : now,
          pinned,
          pinned
        )
      }
      db.run(
        'DELETE FROM rss_discovery WHERE source IN (SELECT url FROM sources WHERE discovery=?)',
        [pinned]
      )
      db.run('DELETE FROM feeds WHERE NOT EXISTS(SELECT 1 FROM sources WHERE feed=feeds.url)')
      // A 304 cannot restore entries removed before the feed limit. Reparse on
      // policy changes while retaining the last successful refresh and retry delay.
      const save = db.query('INSERT OR REPLACE INTO rss_parser_rules(feed,digest) VALUES(?,?)')
      for (const { url, digest } of db
        .query<{ url: string; digest: string | null }, []>(
          'SELECT url,digest FROM feeds LEFT JOIN rss_parser_rules ON feed=url'
        )
        .all()) {
        const { digest: next, scoped } = parserPolicy(url)
        if (next === digest) continue
        if (digest !== null || scoped)
          db.run(
            'UPDATE feeds SET etag=NULL,modified=NULL,due=CASE WHEN failures=0 THEN 0 ELSE due END WHERE url=?',
            [url]
          )
        save.run(url, next)
      }
      // A new inventory or rule set can change recommendations for existing events.
      db.run('DELETE FROM rss_search')
      publish(store, now)
    })()
  } catch (error) {
    db.close()
    throw error
  }
  return store
}

export function publish(db: ReturnType<typeof openStore>, now = Date.now()) {
  const cutoff = new Date(now - retention).toISOString()
  const upper = new Date(now).toISOString()
  const { expiresAt, manifest } = db
    .transaction(() => {
      const policy = publicationPolicy(db)
      if (policy.restricted)
        for (const row of db.query<Source, []>('SELECT url,feed FROM sources').all()) {
          if (
            policy.excluded(new URL(row.url).hostname) ||
            (row.feed && policy.excluded(new URL(row.feed).hostname))
          )
            db.run('DELETE FROM sources WHERE url=?', [row.url])
        }
      db.run('DELETE FROM feeds WHERE NOT EXISTS(SELECT 1 FROM sources WHERE feed=feeds.url)')
      const links = Object.fromEntries(
        db
          .query<Source, []>('SELECT url,feed FROM sources')
          .all()
          .map((r) => [r.url, r.feed])
      )
      const entries = new Map<string, FeedPosts>()
      const update = db.query('UPDATE feeds SET posts=? WHERE url=?')
      let oldest = Infinity
      for (const feed of db
        .query<{ url: string; posts: string }, []>(
          'SELECT url,posts FROM feeds ORDER BY (SELECT min(s.url) FROM sources s WHERE s.feed=feeds.url)'
        )
        .all()) {
        const cached: FeedPosts = JSON.parse(feed.posts)
        const retained = recentPosts(db, cached, now, feed.url, policy)
        const data = JSON.stringify(retained)
        if (data !== feed.posts) update.run(data, feed.url)
        for (const post of retained) oldest = Math.min(oldest, Date.parse(post.published!))
        entries.set(feed.url, retained)
      }

      db.run(
        "DELETE FROM rss_events WHERE json_extract(payload,'$.published') <= ? OR json_extract(payload,'$.published') IS NULL",
        [cutoff]
      )
      db.announcements = db.announcements.filter((post) => post.published! > cutoff)
      const announcements = db.announcements
      // A site-wide feed can be credited to a publisher outside the resource catalog.
      const publishers = new Set<string>()
      for (const row of db.rows) {
        if (!links[row.url]) continue
        const publisher = publicationFor(row)
        if (publisher) publishers.add(publisher.url)
      }
      // A cursor, facet list and compressed export must expire together.
      const expiredSlots = db
        .query<{ slot: number }, [string, string, string]>(`
      SELECT DISTINCT p.slot FROM articles a JOIN positions p ON p.article=a.id
      WHERE (a.source NOT IN (SELECT url FROM sources) AND a.source NOT IN (SELECT value FROM json_each(?)) AND a.url NOT IN (SELECT value FROM json_each(?)))
        OR json_extract(a.payload,'$.published') IS NULL
        OR json_extract(a.payload,'$.published') <= ?
    `)
        .all(
          JSON.stringify([...publishers]),
          JSON.stringify(announcements.map((post) => post.url)),
          cutoff
        )
      for (const { slot } of expiredSlots) {
        db.run('DELETE FROM positions WHERE slot=?', [slot])
        db.run('DELETE FROM publications WHERE slot=?', [slot])
      }

      const posts = collectPosts(
        db.rows,
        links,
        Object.fromEntries(entries),
        announcements
      ).flatMap((post) => policy.apply(post) ?? [])
      identify(db, posts, now)
      const previous = current(db)
      let manifest: Publication | undefined
      if (!posts.length) {
        db.run('DELETE FROM positions; DELETE FROM publications')
      } else {
        const full = JSON.stringify(posts)
        const version = Bun.SHA256.hash(full, 'hex')
        if (previous.version === version) {
          if (
            previous.previous &&
            !db.query('SELECT 1 FROM publications WHERE version=?').get(previous.previous)
          ) {
            delete previous.previous
            db.run('UPDATE publications SET manifest=? WHERE version=?', [
              JSON.stringify(previous),
              version
            ])
          }
        } else {
          manifest = {
            version,
            count: posts.length,
            initial: posts.slice(0, pageSize),
            previous: previous.count ? previous.version : undefined,
            updated: upper
          }
          const slot = db
            .query<{ n: number }, []>('SELECT coalesce(max(slot),0)+1 n FROM publications')
            .get()!.n
          db.run('DELETE FROM publications WHERE slot<?', [slot - 1])
          db.run('DELETE FROM positions WHERE slot<?', [slot - 1])
          buildFeed(db, posts, slot)
          db.run(
            `INSERT OR IGNORE INTO rss_events(url,payload,discovered)
            SELECT a.url,a.payload,? FROM positions p JOIN articles a ON a.id=p.article
            WHERE p.slot=? AND NOT EXISTS(SELECT 1 FROM rss_events e WHERE e.url=a.url)`,
            [now, slot]
          )
          const facets = db
            .query(`
          SELECT DISTINCT a.source,a.name FROM positions i JOIN articles a ON a.id=i.article
          WHERE i.slot=? ORDER BY a.name COLLATE NOCASE
        `)
            .values(slot)
          db.run('INSERT INTO publications VALUES(?,?,?,?,?)', [
            slot,
            version,
            JSON.stringify(manifest),
            Bun.gzipSync(
              posts.some((p) => p.webOnly) ? JSON.stringify(posts.map(redistribute)) : full,
              { level: 6 }
            ),
            JSON.stringify(facets)
          ])
        }
      }
      if (manifest || expiredSlots.length || !posts.length) removeUnpublishedArticles(db)
      // Articles unique to the previous publication expire even if absent from the feed cache.
      const article = db
        .query<{ published: string | null }, []>(
          "SELECT min(json_extract(payload,'$.published')) published FROM articles"
        )
        .get()?.published
      if (article) oldest = Math.min(oldest, Date.parse(article))
      const first = db
        .query<{ published: string }, []>(
          "SELECT min(json_extract(payload,'$.published')) published FROM rss_events"
        )
        .get()?.published
      if (first) oldest = Math.min(oldest, Date.parse(first))
      refreshSearchPages(db, db.matchStudy, now)
      return { manifest, expiresAt: oldest + retention }
    })
    .immediate()
  db.expiresAt = expiresAt
  if (manifest) console.log('Published RSS', manifest.count, manifest.updated, manifest.version)
}

export async function poll(
  db: ReturnType<typeof openStore>,
  concurrency: number,
  now = Date.now(),
  fetcher = fetchFeed,
  discover = discoverFeed
) {
  // A long run of new pins on one platform must not stall other publishers.
  const feeds: Feed[] = []
  const perHost = new Map<string, number>()
  let backlog = false
  const due = db.query<Feed, [number]>(
    'SELECT url,etag,modified,failures,interval FROM feeds WHERE due<=? ORDER BY due'
  )
  for (const feed of due.iterate(now)) {
    const host = new URL(feed.url).hostname
    const count = perHost.get(host) ?? 0
    if (count >= 8) {
      backlog = true
      continue
    }
    feeds.push(feed)
    perHost.set(host, count + 1)
    if (feeds.length === 100) {
      backlog = true
      break
    }
  }
  // Distribute each batch across publishers even when hundreds of their URLs are adjacent.
  const limit = Math.min(32, concurrency * 2)
  const sources: Candidate[] = []
  const hosts = new Set<string>()
  const pending = db.query<Candidate, [number]>(`
    SELECT s.url,s.feed,d.hints,coalesce(d.misses,0) misses,coalesce(d.failures,0) failures
    FROM sources s LEFT JOIN feeds f ON s.feed=f.url LEFT JOIN rss_discovery d ON d.source=s.url
    WHERE s.discovery<=? AND (s.feed IS NULL OR f.failures>=6)
    ORDER BY s.discovery`)
  for (const source of pending.iterate(now)) {
    if (sources.length === limit) {
      backlog = true
      break
    }
    const host = new URL(source.url).hostname
    if (hosts.has(host)) {
      backlog = true
      continue
    }
    hosts.add(host)
    sources.push(source)
  }
  const existing = db.query<{ success: number | null; failures: number }, [string]>(
    'SELECT success,failures FROM feeds WHERE url=?'
  )
  let mapped = 0,
    discoveryErrors = 0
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
          const data = JSON.stringify(recentPosts(db, posts, now, feed.url))
          if (
            db.query('UPDATE feeds SET posts=? WHERE url=? AND posts<>?').run(data, feed.url, data)
              .changes
          )
            changed = true
        }
        db.run(
          'UPDATE feeds SET etag=?,modified=?,checked=?,success=?,failures=0,error=NULL,due=?,interval=? WHERE url=?',
          [
            validators.etag,
            validators.modified,
            now,
            now,
            now + interval + Math.floor(Math.random() * 15000),
            interval,
            feed.url
          ]
        )
      })()
    })
  for (const source of sources)
    enqueue(source.url, async () => {
      let found: Awaited<ReturnType<typeof discoverFeed>>
      try {
        found = await discover(source.url, db.single(source.url), {
          hints: source.hints ? JSON.parse(source.hints) : [],
          misses: source.misses,
          known(link) {
            const saved = existing.get(link)
            if (saved) return saved.success !== null && saved.failures < 6 ? 'ready' : 'unavailable'
          }
        })
      } catch (error) {
        discoveryErrors++
        failures++
        const delay =
          error instanceof HttpError && [401, 403, 404, 410].includes(error.status)
            ? Math.max(day, retryDelay(error, source.failures, now))
            : retryDelay(error, source.failures, now)
        db.transaction(() => {
          db.run(
            `INSERT INTO rss_discovery(source,failures) VALUES(?,1)
            ON CONFLICT(source) DO UPDATE SET failures=failures+1`,
            [source.url]
          )
          db.run('UPDATE sources SET discovery=? WHERE url=?', [now + delay, source.url])
          // A rate limit on one course must also pause discovery for its siblings.
          if (error instanceof HttpError && (error.status === 429 || error.retryAfter)) {
            const host = new URL(source.url).hostname
            const siblings = ['https://' + host + '/*', 'http://' + host + '/*']
            // Keep preview hints from immediately requeueing a rate-limited hostname.
            db.run(
              `INSERT INTO rss_discovery(source,failures)
              SELECT url,1 FROM sources WHERE feed IS NULL AND (url GLOB ? OR url GLOB ?)
              ON CONFLICT(source) DO UPDATE SET failures=max(failures,1)`,
              siblings
            )
            db.run(
              `UPDATE sources SET discovery=?
              WHERE discovery<? AND (url GLOB ? OR url GLOB ?)`,
              [now + delay, now + delay, ...siblings]
            )
          }
        })()
        return
      }
      db.transaction(() => {
        if (
          found &&
          (!db.query('SELECT 1 FROM sources WHERE url=?').get(source.url) ||
            activePolicy(db).excluded(new URL(found.link).hostname))
        )
          return
        if (found) {
          const { link } = found
          if ('posts' in found) {
            const { posts, validators } = found
            const interval = intervalFor(posts, now)
            db.run(
              `INSERT OR IGNORE INTO feeds(url,posts,etag,modified,due,interval,checked,success) VALUES(?,?,?,?,?,?,?,?)`,
              [
                link,
                JSON.stringify(recentPosts(db, posts, now, link)),
                validators.etag,
                validators.modified,
                now + interval + Math.floor(Math.random() * 15000),
                interval,
                now,
                now
              ]
            )
          }
          db.run('INSERT OR IGNORE INTO rss_parser_rules(feed,digest) VALUES(?,?)', [
            link,
            parserPolicy(link).digest
          ])
          db.run('DELETE FROM rss_discovery WHERE source=?', [source.url])
          mapped++
          db.run('UPDATE sources SET feed=? WHERE url=?', [link, source.url])
          if (source.feed)
            db.run(
              'DELETE FROM feeds WHERE url=? AND NOT EXISTS(SELECT 1 FROM sources WHERE feed=?)',
              [source.feed, source.feed]
            )
          changed = true
        } else {
          db.run(
            `INSERT INTO rss_discovery(source,misses) VALUES(?,1)
            ON CONFLICT(source) DO UPDATE SET misses=misses+1, failures=0, hints=NULL`,
            [source.url]
          )
        }
        const delay = found ? week : ([6 * 60 * minute, day, 3 * day][source.misses] ?? week)
        db.run('UPDATE sources SET discovery=? WHERE url=?', [now + delay, source.url])
      })()
    })
  await run(concurrency)
  return {
    checked: feeds.length,
    discovery: sources.length,
    mapped,
    discoveryErrors,
    backlog,
    failures,
    unchanged,
    changed
  }
}
