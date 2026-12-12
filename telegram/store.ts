import { Database } from 'bun:sqlite'

type Event = { sequence: number; url: string; payload: string }
export type Pending = { id: number; payload: string; attempts: number }

export function store(path: string, channel: string, clock = Date.now) {
  const db = new Database(path, { create: true, strict: true })
  db.run(`PRAGMA busy_timeout=3000;PRAGMA secure_delete=ON;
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
    db.run('CREATE INDEX IF NOT EXISTS queue_expiry ON queue(expires)')
  }).immediate()
  const purge = () => db.run('DELETE FROM queue WHERE expires<=? OR expires IS NULL', [clock()])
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
  const save = db.transaction((events: Event[], cursor: number) => {
    for (const event of events) {
      let expires = clock() + 86400000
      try {
        const post = JSON.parse(event.payload)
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
    ingest(source: Database) {
      purge()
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
      const events = source
        .query<Event, [number]>(
          'SELECT sequence,url,payload FROM rss_events WHERE sequence>? ORDER BY sequence LIMIT 500'
        )
        .all(cursor)
      if (!events.length || events[0].sequence > cursor + 1)
        console.warn('RSS sequence gap, events may have expired')
      save(events, events.at(-1)?.sequence ?? latest)
    },
    next() {
      purge()
      return db
        .query<Pending, [string]>(
          'SELECT id,payload,attempts FROM queue WHERE channel=? AND payload IS NOT NULL ORDER BY id LIMIT 1'
        )
        .get(channel)
    },
    finish(id: number, message: number | null) {
      db.run('UPDATE queue SET payload=NULL,message=?,failed=? WHERE id=?', [
        message,
        Number(message === null),
        id
      ])
    },
    delay(until: number, id?: number) {
      db.run('UPDATE progress SET resume=? WHERE channel=?', [until, channel])
      if (id) db.run('UPDATE queue SET attempts=attempts+1 WHERE id=?', [id])
    }
  }
}
