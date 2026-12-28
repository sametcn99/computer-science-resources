import { activePolicy, policyVersion, redistribute } from '../shared/rss/rights'
import { platformTopic } from '../shared/rss/posts'
import { mostRead } from './most-read'
import { initMetrics, recordAttempt } from './metrics'
import { notificationHeaders, perArticle, tooLarge } from '../shared/payloads'
import { Database } from 'bun:sqlite'
import { mkdirSync, existsSync } from 'node:fs'
import { Box, equal, readKey, sha } from '../security/box'
import { privateKey } from './local-key'
import { randomBytes } from 'node:crypto'
import { runtime } from '../shared/runtime/database'
import { matches, render, sampleFor, type Article, type Config } from '../shared/connections'
import { remote, send } from './remote'

const directory = Bun.env.WEBHOOK_STORAGE ?? '.storage/webhooks'
mkdirSync(directory, { recursive: true, mode: 0o700 })
const file = directory + '/connections.sqlite'
const fresh = !existsSync(file)
const keyPath = Bun.env.CONFIG_KEY_FILE
const kek =
  privateKey.key ??
  (keyPath
    ? readKey(keyPath, directory)
    : Bun.env.CSBUDDY_EPHEMERAL === '1' && fresh
      ? randomBytes(32)
      : null)
if (!kek) throw Error('Missing CONFIG_KEY_FILE. Use the offline migration for existing volumes.')
export const db = new Database(file, { create: fresh && !remote })
const version = db.query<{ user_version: number }, []>('PRAGMA user_version').get()!.user_version
if (!fresh && version !== 3) throw Error('Run the offline Connections migration before startup.')
export const box = new Box(db, kek, 'config', fresh)
export const encrypt = (id: string, c: Config) => box.encrypt(id, 'config', id, c)
export const decrypt = (id: string, s: string) => box.decrypt<Config>(id, 'config', id, s)
export const management = (id: string, bearer: string) => box.mac('access', id, sha(bearer))
db.run(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS connections(id TEXT PRIMARY KEY, hash TEXT, config TEXT, status TEXT, challenge TEXT, expires INTEGER, cursor INTEGER, failures INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS items(connection TEXT REFERENCES connections ON DELETE CASCADE,url TEXT, article TEXT, created INTEGER, PRIMARY KEY(connection,url));
CREATE TABLE IF NOT EXISTS deliveries(id TEXT PRIMARY KEY,connection TEXT REFERENCES connections ON DELETE CASCADE, body TEXT,status TEXT,created INTEGER,due INTEGER,attempts INTEGER DEFAULT 0,code INTEGER DEFAULT 0,duration INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS pending_items ON items(connection,created) WHERE article IS NOT NULL;
CREATE INDEX IF NOT EXISTS queue ON deliveries(status,due);
CREATE INDEX IF NOT EXISTS history ON deliveries(connection,created);
CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY,count INTEGER,expires INTEGER);
PRAGMA secure_delete=ON; PRAGMA temp_store=MEMORY;`)

// Older rendered webhook bodies have no reliable publication dates.
db.transaction(() => {
  if (!db.query("SELECT 1 FROM pragma_table_info('items') WHERE name='expires'").get()) {
    db.run(
      'ALTER TABLE items ADD COLUMN expires INTEGER; ALTER TABLE deliveries ADD COLUMN expires INTEGER'
    )
    for (const row of db
      .query<{ connection: string; url: string; article: string }, []>(
        'SELECT connection,url,article FROM items WHERE article IS NOT NULL'
      )
      .all()) {
      const p = box.decrypt<Article>(row.connection, 'article', row.url, row.article)
      db.run('UPDATE items SET expires=? WHERE connection=? AND url=?', [
        expiry(p),
        row.connection,
        row.url
      ])
    }
    // Legacy custom templates need not include a date or URL. Recover a
    // conservative deadline from the consumed item keys for pending sends.
    const pending = db
      .query<{ connection: string }, []>(
        'SELECT DISTINCT connection FROM deliveries WHERE body IS NOT NULL'
      )
      .all()
    if (pending.length) {
      const source = runtime()
      const events =
        source
          ?.query<{ url: string; published: string }, []>(
            "SELECT url,json_extract(payload,'$.published') published FROM rss_events"
          )
          .all() ?? []
      for (const { connection } of pending) {
        const consumed = new Set(
          db
            .query<{ url: string }, [string]>(
              'SELECT url FROM items WHERE connection=? AND article IS NULL'
            )
            .all(connection)
            .map((r) => r.url)
        )
        let earliest = Infinity
        for (const event of events) {
          if (!consumed.size) break
          if (consumed.delete(box.mac('item', connection, event.url)))
            earliest = Math.min(earliest, Date.parse(event.published) + 2592000000)
        }
        const until = consumed.size || !Number.isFinite(earliest) ? 0 : earliest
        db.run('UPDATE deliveries SET expires=? WHERE connection=? AND body IS NOT NULL', [
          until,
          connection
        ])
      }
    }
    db.run('DELETE FROM items WHERE article IS NULL')
    db.run('DELETE FROM deliveries WHERE expires<=?', [Date.now()])
  }
  db.run(
    'CREATE INDEX IF NOT EXISTS items_expiry ON items(expires);CREATE INDEX IF NOT EXISTS delivery_expiry ON deliveries(expires)'
  )
}).immediate()
function expiry(p: Article) {
  return (Date.parse(p.published ?? '') || 0) + 2592000000
}
initMetrics(db)
db.run('CREATE TABLE IF NOT EXISTS retired(owner TEXT,ref TEXT PRIMARY KEY)')
export function remove(id: string) {
  db.transaction(() => {
    if (remote) {
      const row = db
        .query<{ config: string }, [string]>(
          'SELECT config FROM connections WHERE id=? AND endpoint IS NOT NULL'
        )
        .get(id)
      if (row)
        db.run('INSERT OR IGNORE INTO retired VALUES(?,?)', [id, decrypt(id, row.config).secret])
    }
    db.run('DELETE FROM connections WHERE id=?', [id])
  })()
}
export const day = 86400000
export function endpointIndex(url: string) {
  return box.mac('endpoint', new URL(url).href)
}
function stopToken(id: string, epoch: string) {
  return box.mac('unsubscribe', id, epoch)
}
export const siteOrigin = new URL(
  Bun.env.CSBUDDY_DEMO === '1'
    ? 'http://127.0.0.1:3010'
    : (Bun.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev')
).origin
export function unsubscribeUrl(id: string, epoch: string) {
  if (privateKey.key) return ''
  return new URL('/rss#unsubscribe=' + id + '.' + stopToken(id, epoch), siteOrigin).href
}

db.transaction(() => {
  if (db.query<{ user_version: number }, []>('PRAGMA user_version').get()!.user_version) return
  db.run(`ALTER TABLE connections ADD COLUMN delete_at INTEGER;
 ALTER TABLE connections ADD COLUMN pause_reason TEXT;
 ALTER TABLE connections ADD COLUMN endpoint TEXT;
 ALTER TABLE connections ADD COLUMN epoch TEXT;
 ALTER TABLE connections ADD COLUMN recovery_hash TEXT;
 ALTER TABLE connections ADD COLUMN recovery_until INTEGER;
 ALTER TABLE connections ADD COLUMN recovery_enabled INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE connections ADD COLUMN old_stop TEXT;
 CREATE TRIGGER forget_key AFTER DELETE ON connections BEGIN DELETE FROM data_keys WHERE owner=OLD.id; END;
 CREATE INDEX connection_endpoint ON connections(endpoint);
 CREATE INDEX connection_expiry ON connections(delete_at);
 PRAGMA user_version=1;`)
}).immediate()

// Index the more selective dimension first. matches() still enforces the full filter.
export function indexConnection(id: string, c: Config, restoring = false) {
  db.run('DELETE FROM routes WHERE connection=?', [id])
  if (c.feedOnly) return
  if (c.mostRead) {
    // A ranked digest needs a timer even when no new URL has been discovered.
    if (!restoring) db.run('DELETE FROM wakeups WHERE connection=?', [id])
    db.run('INSERT OR IGNORE INTO wakeups(connection,due,ranked_since) VALUES(?,0,?)', [
      id,
      Date.now()
    ])
    return
  }
  db.run('DELETE FROM wakeups WHERE connection=? AND ranked_since IS NOT NULL', [id])
  const routes = c.sources.length
    ? c.sources.map((source) => 'source:' + source)
    : c.topics.length
      ? c.topics.map((topic) => 'topic:' + topic)
      : ['*']
  for (const route of new Set(routes)) db.query('INSERT INTO routes VALUES(?,?)').run(route, id)
  db.run('UPDATE wakeups SET due=0 WHERE connection=?', [id])
}

db.transaction(() => {
  if (db.query<{ user_version: number }, []>('PRAGMA user_version').get()!.user_version >= 2) return
  db.run(`ALTER TABLE connections ADD COLUMN first_failure INTEGER;
 UPDATE connections SET first_failure=delete_at-2592000000 WHERE delete_at IS NOT NULL AND (status='active' OR pause_reason='failure');
 UPDATE connections SET delete_at=NULL WHERE first_failure IS NOT NULL AND failures<20;

 CREATE TABLE progress(id INTEGER PRIMARY KEY,sequence INTEGER,after_id TEXT);
 CREATE TABLE wakeups(connection TEXT PRIMARY KEY REFERENCES connections ON DELETE CASCADE,due INTEGER);
 CREATE INDEX wakeups_due ON wakeups(due);
 CREATE INDEX sending ON deliveries(connection) WHERE status='sending';
 INSERT INTO wakeups SELECT DISTINCT connection,0 FROM items WHERE article IS NOT NULL;
 PRAGMA user_version=3;`)
  const start = db
    .query<{ cursor: number | null }, []>(
      "SELECT min(cursor) cursor FROM connections WHERE status='active'"
    )
    .get()!.cursor
  db.run("INSERT INTO progress VALUES(1,?,'')", [start ?? latest()])
}).immediate()
if (!db.query("SELECT 1 FROM pragma_table_info('wakeups') WHERE name='ranked_since'").get())
  db.run('ALTER TABLE wakeups ADD COLUMN ranked_since INTEGER')
db.run(`CREATE TEMP TABLE routes(selector TEXT,connection TEXT,PRIMARY KEY(selector,connection)) WITHOUT ROWID;
CREATE INDEX temp.routes_connection ON routes(connection);
CREATE TEMP TRIGGER forget_routes AFTER DELETE ON main.connections BEGIN DELETE FROM routes WHERE connection=OLD.id; END;`)
db.transaction(() => {
  for (const row of db.query<Row, []>('SELECT id,config FROM connections').iterate()) {
    const c = decrypt(row.id, row.config)
    if (!c.feedOnly) indexConnection(row.id, c, true)
  }
  db.run("UPDATE deliveries SET status='pending' WHERE status='sending'")
}).immediate()
db.run("CREATE INDEX IF NOT EXISTS active_cursor ON connections(cursor) WHERE status='active'")

export function unsubscribe(id: string, token: string) {
  const row = db.query<Row, [string]>('SELECT * FROM connections WHERE id=?').get(id)
  if (
    !row ||
    row.status === 'pending' ||
    (!equal(stopToken(id, row.epoch), token) &&
      (!row.old_stop || !equal(row.old_stop, box.mac('legacy-stop', id, token))))
  )
    return false
  if (row.status === 'stopped') return true
  db.transaction(() => {
    db.run(
      "UPDATE connections SET status='stopped',pause_reason='recipient',delete_at=?,recovery_hash=NULL WHERE id=?",
      [Date.now() + 90 * day, id]
    )
    db.run("DELETE FROM deliveries WHERE connection=? AND status IN ('pending','sending')", [id])
    db.run('DELETE FROM items WHERE connection=?', [id])
  })()
  return true
}

export type Row = {
  id: string
  config: string
  status: string
  cursor: number
  challenge: string
  expires: number
  epoch: string
  old_stop: string | null
  recovery_enabled: number
  delete_at: number | null
  pause_reason: string | null
}
export function allowed(bucket: string, max: number, period = 3600000) {
  const now = Date.now()
  const row = db
    .query<{ count: number }, [string, number, number, number]>(
      'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count'
    )
    .get(bucket, now + period, now, now)
  return !!row && row.count <= max
}
type Event = { sequence: number; payload: string; discovered: number }
function events(cursor: number) {
  const source = runtime()
  if (!source?.query("SELECT 1 FROM sqlite_master WHERE name='rss_events'").get()) return []
  return source
    .query<Event, [number]>(
      'SELECT sequence,payload,discovered FROM rss_events WHERE sequence>? ORDER BY sequence LIMIT 50'
    )
    .all(cursor)
}
export function latest() {
  const source = runtime()
  if (!source?.query("SELECT 1 FROM sqlite_master WHERE name='rss_events'").get()) return 0
  return (
    source
      .query<{ n: number }, []>("SELECT seq n FROM sqlite_sequence WHERE name='rss_events'")
      .get()?.n ?? 0
  )
}
function article(row: Event): Article {
  const post = JSON.parse(row.payload)
  return {
    ...(Bun.env.PRIVATE_RUNTIME ? post : redistribute(post)),
    discoveredAt: new Date(row.discovered).toISOString()
  }
}
export function recent(c: Config, count: number) {
  if (c.mostRead) return mostRead(c, count) ?? []
  const posts: Article[] = []
  const rows = runtime()
    ?.query<{ payload: string }, []>(
      'SELECT payload FROM articles JOIN positions ON articles.id=positions.article WHERE slot=(SELECT max(slot) FROM publications) ORDER BY positions.id'
    )
    .iterate()
  if (rows)
    for (const row of rows) {
      const post = article({ ...row, sequence: 0, discovered: Date.now() })
      if (matches(c, post)) posts.push(post)
      if (posts.length >= count) break
    }
  return posts
}
function add(id: string, p: Article) {
  if (expiry(p) <= Date.now()) return
  const ref = box.mac('item', id, p.url)
  const insert = db
    .query('INSERT OR IGNORE INTO items(connection,url,article,created,expires) VALUES(?,?,?,?,?)')
    .run(id, ref, box.encrypt(id, 'article', ref, p), Date.now(), expiry(p))
  if (insert.changes) db.query('INSERT OR IGNORE INTO wakeups(connection,due) VALUES(?,0)').run(id)
}
export function activate(id: string, c: Config) {
  indexConnection(id, c)
  db.run(
    "UPDATE connections SET status='active',challenge=NULL,first_failure=NULL,delete_at=NULL,pause_reason=NULL,cursor=?,failures=0 WHERE id=?",
    [latest(), id]
  )
  if (!c.mostRead && c.backfill) for (const post of recent(c, c.backfill)) add(id, post)
}
export function queue(id: string, c: Config, posts: Article[], test = false) {
  if (perArticle(c) && posts.length > 1) {
    for (const post of posts) queue(id, c, [post], test)
    return
  }
  const expires = posts[0] === sampleFor(c) ? Date.now() + day : Math.min(...posts.map(expiry))
  if (expires <= Date.now()) return
  const delivery = crypto.randomUUID()
  const now = Date.now()
  const body = render(
    c,
    posts,
    delivery,
    test ? 'rss.test' : c.schedule === 'Instant' ? 'rss.article.created' : 'rss.digest',
    new Date(now).toISOString()
  )
  const suffix =
    c.provider === 'Discord' || c.provider === 'ntfy'
      ? '\nUnsubscribe: ' + unsubscribeUrl(id, '')
      : ''
  if (
    Buffer.byteLength(body) > 262144 ||
    tooLarge(c, body) ||
    (c.provider === 'Discord' &&
      c.format === 'JSON' &&
      JSON.parse(body)?.content?.length + suffix.length > 2000) ||
    (c.provider === 'ntfy' && c.format === 'Text' && Buffer.byteLength(body + suffix) > 4096) ||
    (c.provider === 'Telegram' && JSON.parse(body).text.length > 4096)
  ) {
    if (posts.length > 1) {
      const split = Math.ceil(posts.length / 2)
      queue(id, c, posts.slice(0, split), test)
      queue(id, c, posts.slice(split), test)
      return
    }
    db.run(
      "INSERT INTO deliveries(id,connection,status,created,due,code) VALUES(?,?,'failed',?,?,413)",
      [delivery, id, now, now]
    )
    return
  }
  db.run(
    "INSERT INTO deliveries(id,connection,body,status,created,due,expires) VALUES(?,?,?,'pending',?,?,?)",
    [
      delivery,
      id,
      box.encrypt(id, 'delivery', delivery, {
        body,
        format: c.format,
        notification: notificationHeaders(c, posts[0]),
        // Keep source data inside the existing encrypted envelope. It permits
        // selective redaction even if the template omitted all original URLs.
        posts,
        test
      }),
      now,
      now,
      expires
    ]
  )
}
export function testDelivery(id: string, c: Config) {
  queue(id, c, [recent(c, 1)[0] ?? sampleFor(c)], true)
}

export function due(c: Config, created: number, now: number) {
  if (!c.quietStart && c.schedule === 'Instant') return true
  const local = new Intl.DateTimeFormat('en-GB', {
    timeZone: c.timezone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short'
  })
  const parts = Object.fromEntries(local.formatToParts(now).map((p) => [p.type, p.value]))
  const time = parts.hour + ':' + parts.minute
  if (
    c.quietStart &&
    (c.quietStart < c.quietEnd
      ? time >= c.quietStart && time < c.quietEnd
      : time >= c.quietStart || time < c.quietEnd)
  )
    return false
  if (c.schedule === 'Instant') return true
  const minutes = (
    { '15 minutes': 15, Hourly: 60, '6 hours': 360, Custom: c.interval } as Record<string, number>
  )[c.schedule]
  if (minutes) return now - created >= minutes * 60000

  const distance =
    c.schedule === 'Weekly'
      ? (['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday) - c.weekday + 7) %
        7
      : 0
  const offset =
    distance * 1440 +
    (+time.slice(0, 2) - +c.time.slice(0, 2)) * 60 +
    +time.slice(3) -
    +c.time.slice(3)
  const elapsed = offset < 0 ? offset + (c.schedule === 'Weekly' ? 10080 : 1440) : offset
  return now - (now % 60000) - elapsed * 60000 >= created
}
// Commit the cursor and its matches together, including partial high-fanout events.
export const ingest = db.transaction(() => {
  const cursor = db
    .query<{ sequence: number; after_id: string }, []>('SELECT * FROM progress WHERE id=1')
    .get()!
  let remaining = 500
  let inspected = 0
  const floor = db
    .query<{ floor: number | null }, []>(
      "SELECT min(cursor) floor FROM connections WHERE status='active'"
    )
    .get()!.floor
  if (floor === null) return { inspected: 0, backlog: false }
  if (floor > cursor.sequence) {
    cursor.sequence = floor
    cursor.after_id = ''
  }
  const batch = events(cursor.sequence)
  for (const event of batch) {
    const post = article(event)
    // A single subscription can match both the publisher topic and its platform.
    const platform = platformTopic(post.source)
    const candidates = db
      .query<
        { id: string; config: string },
        [string, string, string | null, string, number, number]
      >(
        `SELECT DISTINCT c.id,c.config FROM routes r JOIN connections c ON c.id=r.connection
 WHERE r.selector IN ('*',?,?,?) AND r.connection>? AND c.status='active' AND c.cursor<?
 ORDER BY r.connection LIMIT ?`
      )
      .all(
        'source:' + post.source.url,
        'topic:' + post.source.topic,
        platform ? 'topic:' + platform : null,
        cursor.after_id,
        event.sequence,
        remaining
      )
    for (const row of candidates) {
      if (matches(decrypt(row.id, row.config), post)) add(row.id, post)
    }
    inspected += candidates.length
    remaining -= candidates.length
    if (!remaining) {
      cursor.after_id = candidates.at(-1)!.id
      break
    }
    cursor.sequence = event.sequence
    cursor.after_id = ''
  }
  if (batch.length)
    db.run('UPDATE progress SET sequence=?,after_id=? WHERE id=1', [
      cursor.sequence,
      cursor.after_id
    ])
  return { inspected, backlog: !remaining || batch.length === 50 }
})

type Ready = Pick<Row, 'id' | 'config'> & { ranked_since: number | null }

function consumeRanking(row: Ready, c: Config) {
  const now = Date.now()
  db.run('UPDATE wakeups SET due=? WHERE connection=?', [
    (Math.floor(now / 60000) + 1) * 60000,
    row.id
  ])
  if (!due(c, row.ranked_since ?? now, now)) return
  const posts = mostRead(c, c.limit)
  if (!posts) return
  if (c.schedule === 'Instant') {
    // Remember only the URLs that actually entered this connection's top N.
    for (const post of posts) {
      const inserted = db
        .query('INSERT OR IGNORE INTO items(connection,url,created,expires) VALUES(?,?,?,?)')
        .run(row.id, box.mac('item', row.id, post.url), now, expiry(post))
      if (inserted.changes) queue(row.id, c, [post])
    }
  } else if (posts.length) queue(row.id, c, posts)
  // Anchor interval schedules to the minute to avoid drifting a minute per run.
  const since = now - (now % 60000) + (c.schedule === 'Daily' || c.schedule === 'Weekly' ? 1 : 0)
  db.run('UPDATE wakeups SET ranked_since=? WHERE connection=?', [since, row.id])
}

function consume(row: Ready) {
  const c: Config = decrypt(row.id, row.config)
  if (c.mostRead) return consumeRanking(row, c)
  const pending = db
    .query<{ url: string; article: string; created: number }, [string, number]>(
      "SELECT url,article,created FROM items WHERE connection=? AND article IS NOT NULL AND expires>unixepoch('subsec')*1000 ORDER BY created LIMIT ?"
    )
    .all(row.id, c.schedule === 'Instant' ? 1 : c.limit)
  if (!pending.length) {
    db.run('DELETE FROM wakeups WHERE connection=?', [row.id])
    return
  }
  if (!due(c, pending[0].created, Date.now())) {
    db.run('UPDATE wakeups SET due=? WHERE connection=?', [
      (Math.floor(Date.now() / 60000) + 1) * 60000,
      row.id
    ])
    return
  }
  db.run('UPDATE wakeups SET due=? WHERE connection=?', [Date.now(), row.id])
  db.transaction(() => {
    const posts: Article[] = pending.map((p) =>
      box.decrypt<Article>(row.id, 'article', p.url, p.article)
    )
    queue(row.id, c, posts)
    for (const post of pending)
      db.run('UPDATE items SET article=NULL WHERE connection=? AND url=?', [row.id, post.url])
  })()
}
const delays = [60, 300, 1800, 7200, 43200]
export function reserveDelivery(c: Config, connection: string, start = Date.now()) {
  return db.transaction(() => {
    const limits = [
      { bucket: 'day:' + connection, max: 500, period: day },
      { bucket: 'host:' + box.mac('host', new URL(c.url).hostname), max: 120, period: 60000 }
    ]
    if (c.provider === 'Slack')
      limits.push({ bucket: 'slack:' + endpointIndex(c.url), max: 1, period: 1050 })
    if (c.provider === 'Telegram')
      limits.push({
        bucket: 'telegram:' + endpointIndex(c.url + '#' + c.telegramChatId.toLowerCase()),
        max: 1,
        period: c.telegramChatId.startsWith('-') ? 3100 : 1050
      })
    for (const { bucket, max } of limits) {
      const limited = db
        .query<{ expires: number }, [string, number, number]>(
          'SELECT expires FROM limits WHERE bucket=? AND expires>? AND count>=?'
        )
        .get(bucket, start, max)
      if (limited) return limited.expires
    }
    for (const { bucket, max, period } of limits) allowed(bucket, max, period)
  })()
}
async function dispatch() {
  const job = db
    .query<
      {
        id: string
        connection: string
        config: string
        epoch: string
        attempts: number
        body: string
      },
      [number]
    >(`SELECT d.id,d.connection,c.config,c.epoch,d.attempts,d.body FROM deliveries d JOIN connections c ON c.id=d.connection
 WHERE c.status='active' AND d.status='pending' AND d.due<=? AND d.expires>unixepoch('subsec')*1000 AND NOT EXISTS(SELECT 1 FROM deliveries busy WHERE busy.connection=d.connection AND busy.status='sending') ORDER BY d.due LIMIT 1`)
    .get(Date.now())
  if (!job) return false
  const start = Date.now()
  const c: Config = decrypt(job.connection, job.config)
  const limitReset = reserveDelivery(c, job.connection, start)
  if (limitReset) {
    db.run('UPDATE deliveries SET due=? WHERE id=?', [limitReset, job.id])
    return true
  }
  db.run("UPDATE deliveries SET status='sending' WHERE id=?", [job.id])
  const stored = box.decrypt<
    string | { body: string; format: Config['format']; notification?: Record<string, string> }
  >(job.connection, 'delivery', job.id, job.body)
  const request = typeof stored === 'string' ? { body: stored, format: c.format } : stored
  const { code, retry } = await send(
    { ...c, format: request.format },
    request.body,
    job.id,
    unsubscribeUrl(job.connection, job.epoch),
    request.notification
  ).catch(() => ({
    code: 0,
    retry: 0
  }))
  const ok = code >= 200 && code < 300
  const retryable = (!code || code === 429 || code >= 500) && job.attempts < delays.length
  const status = ok ? 'success' : retryable ? 'pending' : 'failed'
  db.transaction(() => {
    const changed = db
      .query(
        'UPDATE deliveries SET status=?,attempts=attempts+1,code=?,duration=?,attempted=?,due=? WHERE id=?'
      )
      .run(
        status,
        code,
        Date.now() - start,
        Date.now(),
        Date.now() + Math.max(retry || 0, (delays[job.attempts] ?? 0) * 1000),
        job.id
      )
    if (!changed.changes) return
    if (ok) db.run('UPDATE deliveries SET body=NULL WHERE id=?', [job.id])
    recordAttempt(db, c.provider, ok, job.attempts > 0, Date.now() - start)
    if (ok) {
      db.run(
        "UPDATE connections SET failures=0,first_failure=NULL,delete_at=NULL WHERE id=? AND status='active'",
        [job.connection]
      )
      return
    }
    // Keep the first failure deadline across retries and automatic pauses.
    const permanent = +[401, 403, 404, 410].includes(code)
    db.run(
      `UPDATE connections SET failures=failures+1,first_failure=coalesce(first_failure,?),
      delete_at=CASE WHEN failures>=19 THEN coalesce(first_failure,?)+? END,
      pause_reason=CASE WHEN ? OR failures>=19 THEN 'failure' END,
      status=CASE WHEN ? OR failures>=19 THEN 'paused' ELSE status END
      WHERE id=? AND status='active'`,
      [start, start, 30 * day, permanent, permanent, job.connection]
    )
  })()
  return true
}
db.run('CREATE TABLE IF NOT EXISTS applied_policy(id INTEGER PRIMARY KEY,version TEXT)')
export function reconcileRights() {
  const source = runtime()
  if (!source) return
  const version = policyVersion(source)
  if (
    !version ||
    version ===
      db.query<{ version: string }, []>('SELECT version FROM applied_policy WHERE id=1').get()
        ?.version
  )
    return
  const policy = activePolicy(source)
  const allowedPost = (p: Article) => {
    const next = policy.apply(p)
    return next && redistribute(next)
  }
  db.transaction(() => {
    if (policy.restricted) {
      for (const row of db
        .query<{ connection: string; url: string; article: string }, []>(
          'SELECT connection,url,article FROM items WHERE article IS NOT NULL'
        )
        .all()) {
        const { connection: id, url } = row
        const post = allowedPost(box.decrypt<Article>(id, 'article', url, row.article))
        if (!post) db.run('DELETE FROM items WHERE connection=? AND url=?', [id, url])
        else
          db.run('UPDATE items SET article=? WHERE connection=? AND url=?', [
            box.encrypt(id, 'article', url, post),
            id,
            url
          ])
      }
      for (const row of db
        .query<
          { id: string; connection: string; body: string; config: string; created: number },
          []
        >(
          `SELECT d.id,d.connection,d.body,c.config,d.created FROM deliveries d JOIN connections c ON c.id=d.connection WHERE d.body IS NOT NULL`
        )
        .all()) {
        const { connection: id, body } = row
        const envelope = box.decrypt<{ posts?: Article[]; test?: boolean }>(
          id,
          'delivery',
          row.id,
          body
        )
        const posts = envelope.posts?.flatMap((p) => allowedPost(p) ?? [])
        // Legacy rendered requests cannot be traced reliably. Never send a stale copy.
        if (!posts?.length) {
          db.run('DELETE FROM deliveries WHERE id=?', [row.id])
          continue
        }
        if (JSON.stringify(posts) === JSON.stringify(envelope.posts)) continue
        const c = decrypt(id, row.config)
        const event = envelope.test
          ? 'rss.test'
          : c.schedule === 'Instant'
            ? 'rss.article.created'
            : 'rss.digest'
        const updated = {
          ...envelope,
          posts,
          body: render(c, posts, row.id, event, new Date(row.created).toISOString()),
          notification: notificationHeaders(c, posts[0])
        }
        db.run('UPDATE deliveries SET body=? WHERE id=?', [
          box.encrypt(id, 'delivery', row.id, updated),
          row.id
        ])
      }
    }
    db.run('INSERT OR REPLACE INTO applied_policy VALUES(1,?)', [version])
  })()
}
export async function tick() {
  reconcileRights()
  const { backlog } = ingest()
  const ready = db
    .query<
      Ready,
      [number]
    >(`SELECT c.id,c.config,w.ranked_since FROM wakeups w JOIN connections c ON c.id=w.connection
 WHERE w.due<=? AND c.status='active' ORDER BY w.due LIMIT 100`)
    .all(Date.now())
  db.transaction(() => {
    for (const row of ready) consume(row)
  })()
  const sent = await Promise.all(Array.from({ length: 4 }, dispatch))
  return backlog || ready.length === 100 || sent.some(Boolean)
}
export function cleanup(now = Date.now()) {
  db.run('DELETE FROM delivery_metrics WHERE bucket<?', [now - day])
  for (const { id } of db
    .query<{ id: string }, [number]>('SELECT id FROM connections WHERE delete_at<=?')
    .all(now))
    remove(id)
  db.run("DELETE FROM deliveries WHERE created<? AND status IN ('success','failed')", [
    now - 604800000
  ])
  db.run('DELETE FROM items WHERE expires<=?', [now])
  db.run('DELETE FROM deliveries WHERE expires<=?', [now])
  db.run('DELETE FROM limits WHERE expires<?', [now])
}
