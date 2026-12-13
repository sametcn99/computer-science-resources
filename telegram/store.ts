import { policyVersion, activePolicy, redistribute } from '../shared/rss/rights'
import type { Post } from '../shared/rss/posts'
import { Database } from 'bun:sqlite'

import type { Active, Stack } from './stack'

type Event = { sequence: number; url: string; payload: string }
export type Pending = {
  id: number
  payload: string
  attempts: number
  expires: number
  solo: number
}

// Use the same expression for the index and lookup, including pre-existing queue rows.
const publisherKey = `CASE WHEN json_valid(payload) THEN
  CASE WHEN json_extract(payload,'$.kind') IS NULL THEN json_extract(payload,'$.source.url') END
END`

export function store(path: string, channel: string, clock = Date.now) {
  const db = new Database(path, { create: true, strict: true })
  db.run(`PRAGMA busy_timeout=3000;PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS applied_policy(id INTEGER PRIMARY KEY,version TEXT);
    CREATE TABLE IF NOT EXISTS channel_stack(channel TEXT PRIMARY KEY,message INTEGER,body TEXT,expires INTEGER);
    CREATE TABLE IF NOT EXISTS progress(channel TEXT PRIMARY KEY, cursor INTEGER, chat INTEGER, resume INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS queue(id INTEGER PRIMARY KEY, channel TEXT, url TEXT, payload TEXT,
      attempts INTEGER DEFAULT 0, message INTEGER, failed INTEGER, UNIQUE(channel,url));
    CREATE INDEX IF NOT EXISTS pending ON queue(channel,id) WHERE payload IS NOT NULL;`)
  db.transaction(() => {
    if (!db.query("SELECT 1 FROM pragma_table_info('queue') WHERE name='expires'").get()) {
      db.run('ALTER TABLE queue ADD COLUMN expires INTEGER')
      // Finished legacy rows have no article timestamps. The progress cursor already covers them.
      db.run('DELETE FROM queue WHERE payload IS NULL')
      db.run(
        "UPDATE queue SET expires=coalesce(json_extract(payload,'$.expiresAt'),cast(unixepoch(json_extract(payload,'$.published'),'subsec')*1000 as integer)+2592000000,0) WHERE json_valid(payload)"
      )
    }
    if (!db.query("SELECT 1 FROM pragma_table_info('queue') WHERE name='solo'").get())
      db.run('ALTER TABLE queue ADD COLUMN solo INTEGER DEFAULT 0')
    db.run(`CREATE INDEX IF NOT EXISTS pending_publisher ON queue(channel, ${publisherKey}, id)
      WHERE payload IS NOT NULL AND solo=0`)
    db.run('CREATE INDEX IF NOT EXISTS queue_expiry ON queue(expires)')
  }).immediate()
  const purge = () => {
    const now = clock()
    db.run('DELETE FROM queue WHERE expires<=? OR expires IS NULL', [now])
    db.run('DELETE FROM channel_stack WHERE expires<=?', [now])
  }
  const closeStack = () => db.run('DELETE FROM channel_stack WHERE channel=?', [channel])
  const pending = (limit: number) => {
    purge()
    return db
      .query<Pending, [string, number]>(
        'SELECT id,payload,attempts,expires,solo FROM queue WHERE channel=? AND payload IS NOT NULL ORDER BY id LIMIT ?'
      )
      .all(channel, limit)
  }
  const finish = (id: number, message: number | null) => {
    db.run('UPDATE queue SET payload=NULL,message=?,failed=? WHERE channel=? AND id=?', [
      message,
      Number(message === null),
      channel,
      id
    ])
  }
  const delay = (until: number, id?: number) => {
    db.run('UPDATE progress SET resume=? WHERE channel=?', [until, channel])
    if (id) db.run('UPDATE queue SET attempts=attempts+1 WHERE id=? AND channel=?', [id, channel])
  }
  purge()
  db.run('INSERT OR IGNORE INTO progress(channel) VALUES(?)', [channel])
  const progress = () =>
    db
      .query<{ cursor: number | null; chat: number | null; resume: number }, [string]>(
        'SELECT * FROM progress WHERE channel=?'
      )
      .get(channel)!
  const enqueue = db.query(
    'INSERT OR IGNORE INTO queue(channel,url,payload,expires) VALUES(?,?,?,?)'
  )
  function reconcile(source: Database) {
    const version = policyVersion(source)
    if (
      !version ||
      version ===
        db.query<{ version: string }, []>('SELECT version FROM applied_policy WHERE id=1').get()
          ?.version
    )
      return
    const policy = activePolicy(source)
    db.transaction(() => {
      // An editable tail can contain revoked excerpts even after acknowledgment.
      if (policy.restricted) {
        db.run('DELETE FROM channel_stack')
        const exists = source.query('SELECT 1 FROM rss_events WHERE url=?')
        for (const row of db
          .query<{ id: number; url: string; message: number | null }, []>(
            'SELECT id,url,message FROM queue WHERE payload IS NULL'
          )
          .all()) {
          if (exists.get(row.url)) continue
          if (row.message) console.warn('Review previously sent Telegram message', row.message)
          db.run('DELETE FROM queue WHERE id=?', [row.id])
        }
      }
      for (const { id, payload } of db
        .query<Pending, []>('SELECT id,payload FROM queue WHERE payload IS NOT NULL')
        .all()) {
        const post = policy.apply(JSON.parse(payload) as Post)
        if (!post) db.run('DELETE FROM queue WHERE id=?', [id])
        else
          db.run('UPDATE queue SET payload=? WHERE id=?', [JSON.stringify(redistribute(post)), id])
      }
      db.run('INSERT OR REPLACE INTO applied_policy VALUES(1,?)', [version])
    })()
  }
  const save = db.transaction((events: Event[], cursor: number) => {
    for (const event of events) {
      let expires = clock() + 86400000
      try {
        const post = JSON.parse(event.payload)
        event.payload = JSON.stringify(redistribute(post))
        expires = post.expiresAt ?? Date.parse(post.published) + 2592000000
      } catch {
        /* Invalid events are handled by the publisher. */
      }
      if (expires > clock()) enqueue.run(channel, event.url, event.payload, expires)
    }
    db.run('UPDATE progress SET cursor=? WHERE channel=?', [cursor, channel])
  })
  return {
    db,
    progress,
    purge,
    bind(chat: number) {
      const prior = progress().chat
      if (prior !== null && prior !== chat) return false
      db.run('UPDATE progress SET chat=? WHERE channel=?', [chat, channel])
      return true
    },
    reconcile,
    ingest(source: Database) {
      purge()
      reconcile(source)
      const { cursor } = progress()
      const latest =
        source
          .query<{ n: number }, []>("SELECT seq n FROM sqlite_sequence WHERE name='rss_events'")
          .get()?.n ?? 0
      if (cursor === null || latest < cursor) {
        if (cursor !== null) console.warn('RSS sequence reset, skipping existing history')
        save([], latest)
        return
      }
      if (latest === cursor) return
      // Drain the snapshot before delivery so a single import cannot split at page boundaries.
      const page = source.query<Event, [number, number]>(
        'SELECT sequence,url,payload FROM rss_events WHERE sequence>? AND sequence<=? ORDER BY sequence LIMIT 500'
      )
      let after = cursor
      while (after < latest) {
        const events = page.all(after, latest)
        if (!events.length || events[0].sequence > after + 1)
          console.warn('RSS sequence gap, events may have expired')
        after = events.at(-1)?.sequence ?? latest
        save(events, after)
      }
    },
    next: () => pending(1)[0] ?? null,
    pending,
    pendingPublisher(source: string, after: number) {
      // Each article needs at least two of the 500 blocks. Limit matches, not queue depth.
      return db
        .query<Pending, [string, string, number]>(
          `SELECT id,payload,attempts,expires,solo FROM queue
           WHERE channel=? AND payload IS NOT NULL AND solo=0 AND ${publisherKey}=? AND id>?
           ORDER BY id LIMIT 249`
        )
        .all(channel, source, after)
    },
    pendingResources() {
      return db
        .query<Pending, [string]>(
          `SELECT id,payload,attempts,expires,solo FROM queue WHERE channel=? AND payload IS NOT NULL
         AND CASE WHEN json_valid(payload) THEN json_extract(payload,'$.kind') END='resource' ORDER BY id`
        )
        .all(channel)
    },
    finish,
    delay,
    closeStack,
    active(): Active | undefined {
      const row = db
        .query<{ message: number; body: string }, [string, number]>(
          'SELECT message,body FROM channel_stack WHERE channel=? AND expires>?'
        )
        .get(channel, clock())
      if (row) return { id: row.message, stack: JSON.parse(row.body) }
    },
    acknowledge: db.transaction(
      (rows: Pending[], message: number, stack: Stack | undefined, until: number) => {
        for (const row of rows) finish(row.id, message)
        closeStack()
        if (stack)
          db.run('INSERT INTO channel_stack(channel,message,body,expires) VALUES(?,?,?,?)', [
            channel,
            message,
            JSON.stringify(stack),
            stack.expires
          ])
        delay(until)
      }
    ),
    retrySeparate: db.transaction((until: number, soloId?: number) => {
      closeStack()
      if (soloId)
        db.run('UPDATE queue SET solo=1,attempts=0 WHERE channel=? AND id=?', [channel, soloId])
      delay(until)
    })
  }
}
