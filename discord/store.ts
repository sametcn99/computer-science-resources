import { Database } from 'bun:sqlite'
import type { Post } from '../shared/rss/posts'
import { policyVersion } from '../shared/rss/rights'
import { type Catalog, type Filters, readPost, schema } from './filters'

export type Subscription = {
  guild: string
  channel: string
  revision: string
  start: number
  paused: number
  count: number
  retry: number
  attempts: number
  last: number | null
  error: number | null
  filters: Filters
}
type Row = Omit<Subscription, 'filters'> & { filters: string }
export type Item = { sequence: number; post: Post }
export type Stack = { message: string; items: Item[]; invite: boolean }
export type Batch = { items: Item[]; edit?: Stack; report?: { period: string; day: string } }
const select =
  'SELECT s.*,f.filters FROM subscriptions s JOIN subscription_filters f USING(channel)'
function decode(row: Row): Subscription {
  return { ...row, filters: schema.parse(JSON.parse(row.filters)) }
}
export function latest(source: Database) {
  return (
    source
      .query<{ seq: number }, []>("SELECT seq FROM sqlite_sequence WHERE name='rss_events'")
      .get()?.seq ?? 0
  )
}
export class Store {
  db: Database
  constructor(
    path: string,
    readonly catalog: Catalog,
    readonly now = Date.now
  ) {
    const db = new Database(path, { create: true, strict: true })
    this.db = db
    db.run(`PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS guilds(guild TEXT PRIMARY KEY,joined INTEGER,welcome INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS subscriptions(channel TEXT PRIMARY KEY,guild TEXT NOT NULL REFERENCES guilds ON DELETE CASCADE,
 revision TEXT,start INTEGER,paused INTEGER DEFAULT 0,count INTEGER DEFAULT 0,retry INTEGER DEFAULT 0,attempts INTEGER DEFAULT 0,last INTEGER,error INTEGER);
 CREATE TABLE IF NOT EXISTS subscription_filters(channel TEXT PRIMARY KEY REFERENCES subscriptions ON DELETE CASCADE,filters TEXT);
 CREATE TABLE IF NOT EXISTS progress(id INTEGER PRIMARY KEY,cursor INTEGER,policy TEXT);
 CREATE TABLE IF NOT EXISTS events(sequence INTEGER PRIMARY KEY,source TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS deliveries(channel TEXT REFERENCES subscriptions ON DELETE CASCADE,sequence INTEGER REFERENCES events ON DELETE CASCADE,PRIMARY KEY(channel,sequence));
 CREATE INDEX IF NOT EXISTS delivery_event ON deliveries(sequence);
 CREATE TABLE IF NOT EXISTS channel_stacks(channel TEXT PRIMARY KEY REFERENCES subscriptions ON DELETE CASCADE,message TEXT,ids TEXT,expires INTEGER,invite INTEGER);
 CREATE TABLE IF NOT EXISTS channel_reports(channel TEXT REFERENCES subscriptions ON DELETE CASCADE,period TEXT,day TEXT,PRIMARY KEY(channel,period));
 CREATE TABLE IF NOT EXISTS application_emojis(name TEXT PRIMARY KEY,id TEXT,hash TEXT);`)
  }
  join(guild: string, joined: number) {
    const row = this.db
      .query<{ joined: number }, [string]>('SELECT joined FROM guilds WHERE guild=?')
      .get(guild)
    if (row?.joined === joined) return false
    this.db.run('INSERT OR REPLACE INTO guilds(guild,joined) VALUES(?,?)', [guild, joined])
    return true
  }
  leave(guild: string) {
    this.db.run('DELETE FROM guilds WHERE guild=?', [guild])
  }
  remove(channel: string) {
    this.db.run('DELETE FROM subscriptions WHERE channel=?', [channel])
  }
  get(channel: string) {
    const row = this.db.query<Row, [string]>(select + ' WHERE channel=?').get(channel)
    return row && decode(row)
  }
  list() {
    return this.db.query<Row, []>(select).all().map(decode)
  }
  save(
    guild: string,
    channel: string,
    filters: Filters,
    source: Database,
    revision?: string,
    paused = false
  ) {
    const f = schema.parse(filters)
    return this.db.transaction(() => {
      const old = this.get(channel)
      if (old?.revision !== revision || (old && old.guild !== guild)) return false
      // Consume the pending prefix against the old selection before widening it.
      if (old && !old.paused && !paused) this.ingest(source)
      const start = latest(source)
      this.db.run(
        `INSERT INTO subscriptions(guild,channel,revision,start,paused) VALUES(?,?,?,?,?)
 ON CONFLICT(channel) DO UPDATE SET revision=excluded.revision,start=excluded.start,paused=excluded.paused,retry=0,error=NULL,attempts=0`,
        [guild, channel, crypto.randomUUID(), start, Number(paused)]
      )
      this.db.run('INSERT OR REPLACE INTO subscription_filters VALUES(?,?)', [
        channel,
        JSON.stringify(f)
      ])
      this.closeStack(channel)
      if (paused) this.db.run('DELETE FROM deliveries WHERE channel=?', [channel])
      else if (old) this.recheck(channel, f, source)
      return true
    })()
  }
  closeStack(channel: string) {
    this.db.run('DELETE FROM channel_stacks WHERE channel=?', [channel])
  }
  private recheck(channel: string, f: Filters, source: Database) {
    for (const { sequence } of this.db
      .query<{ sequence: number }, [string]>('SELECT sequence FROM deliveries WHERE channel=?')
      .all(channel)) {
      const p = this.post(source, sequence)
      if (!p || !this.catalog.accepts(f, p)) this.drop(channel, sequence)
    }
  }
  purge() {
    this.db.run('DELETE FROM events WHERE expires<=?', [this.now()])
    this.db.run('DELETE FROM channel_stacks WHERE expires<=?', [this.now()])
  }
  // Only references are queued. Re-read current worker data, including removals and
  // excerpt restrictions, whenever a message is rendered.
  post(source: Database, id: number) {
    const row = source
      .query<{ payload: string }, [number]>('SELECT payload FROM rss_events WHERE sequence=?')
      .get(id)
    return row && readPost(row.payload, this.now())
  }
  ingest(source: Database) {
    this.purge()
    const high = latest(source)
    const progress = this.db
      .query<{ cursor: number; policy: string }, []>('SELECT * FROM progress WHERE id=1')
      .get()
    const policy = policyVersion(source) ?? ''
    const checkpoint = this.db.query('INSERT OR REPLACE INTO progress VALUES(1,?,?)')
    if (!progress || progress.cursor > high) {
      this.db.transaction(() => {
        if (progress) {
          this.db.run('DELETE FROM events;DELETE FROM channel_stacks')
          this.db.run('UPDATE subscriptions SET start=?', [high])
        }
        checkpoint.run(high, policy)
      })()
      return
    }
    let cursor = progress.cursor
    if (progress.policy !== policy) {
      this.db.transaction(() => {
        this.db.run('DELETE FROM channel_stacks')
        for (const s of this.list()) this.recheck(s.channel, s.filters, source)
        checkpoint.run(cursor, policy)
      })()
    }
    if (cursor === high) return
    const byKey = new Map<string, Subscription[]>()
    for (const s of this.list()) {
      if (s.paused) continue
      for (const key of s.filters.sources.length
        ? s.filters.sources
        : s.filters.paths.length
          ? s.filters.paths
          : ['*']) {
        const bucket = byKey.get(key) ?? []
        bucket.push(s)
        byKey.set(key, bucket)
      }
    }
    const put = this.db.query('INSERT OR IGNORE INTO events VALUES(?,?,?)')
    const enqueue = this.db.query('INSERT OR IGNORE INTO deliveries VALUES(?,?)')
    const page = source.query<{ sequence: number; payload: string }, [number, number]>(
      'SELECT sequence,payload FROM rss_events WHERE sequence>? AND sequence<=? ORDER BY sequence LIMIT 500'
    )
    while (cursor < high) {
      const rows = page.all(cursor, high)
      this.db.transaction(() => {
        for (const { sequence, payload } of rows) {
          const p = readPost(payload, this.now())
          if (!p) continue
          const parts = this.catalog.path(p)?.split('/') ?? []
          const keys = [
            '*',
            this.catalog.source(p).url,
            ...parts.map((_, i) => parts.slice(0, i + 1).join('/'))
          ]
          for (const key of keys)
            for (const s of byKey.get(key) ?? []) {
              if (sequence <= s.start || !this.catalog.accepts(s.filters, p)) continue
              put.run(sequence, p.kind ? '' : p.source.url, p.expiresAt)
              enqueue.run(s.channel, sequence)
            }
        }
        cursor = rows.at(-1)?.sequence ?? high
        checkpoint.run(cursor, policy)
      })()
    }
  }
  pending(channel: string) {
    return this.db
      .query<{ n: number }, [string]>('SELECT count(*) n FROM deliveries WHERE channel=?')
      .get(channel)!.n
  }
  drop(channel: string, id: number) {
    this.db.run('DELETE FROM deliveries WHERE channel=? AND sequence=?', [channel, id])
  }
  next(s: Subscription, source: Database): Batch | undefined {
    const { channel } = s
    const head = this.db
      .query<{ source: string }, [string]>(
        'SELECT source FROM deliveries JOIN events USING(sequence) WHERE channel=? ORDER BY sequence LIMIT 1'
      )
      .get(channel)
    if (!head) return
    const ids = this.db
      .query<{ sequence: number }, [string, string, number]>(
        'SELECT sequence FROM deliveries JOIN events USING(sequence) WHERE channel=? AND source=? ORDER BY sequence LIMIT ?'
      )
      .all(channel, head.source, head.source ? 10 : -1)
    const items: Item[] = []
    for (const { sequence } of ids) {
      const post = this.post(source, sequence)
      if (!post || !this.catalog.accepts(s.filters, post)) {
        this.drop(channel, sequence)
        continue
      }
      items.push({ sequence, post })
    }
    if (!items.length) return
    const tail = this.db
      .query<{ message: string; ids: string; invite: number }, [string]>(
        'SELECT message,ids,invite FROM channel_stacks WHERE channel=?'
      )
      .get(channel)
    if (head.source && tail) {
      const prior: Item[] = []
      for (const sequence of JSON.parse(tail.ids)) {
        const post = this.post(source, sequence)
        if (!post || post.source.url !== head.source || !this.catalog.accepts(s.filters, post))
          return { items }
        prior.push({ post, sequence })
      }
      return { items, edit: { items: prior, message: tail.message, invite: !!tail.invite } }
    }
    return { items }
  }
  reported(channel: string, period: string, day: string) {
    return !!this.db
      .query('SELECT 1 FROM channel_reports WHERE channel=? AND period=? AND day>=?')
      .get(channel, period, day)
  }
  record(channel: string, period: string, day: string) {
    this.db.run('INSERT OR REPLACE INTO channel_reports VALUES(?,?,?)', [channel, period, day])
  }
  ack(s: Subscription, b: Batch, message: string, invite: boolean) {
    this.db.transaction(() => {
      const current = this.get(s.channel)
      if (!current || current.revision !== s.revision) return
      const { channel } = s
      if (b.report) this.record(channel, b.report.period, b.report.day)
      else for (const item of b.items) this.drop(channel, item.sequence)
      this.closeStack(channel)
      if (!b.report && !b.items[0].post.kind) {
        const all = [...(b.edit?.items ?? []), ...b.items]
        this.db.run('INSERT INTO channel_stacks VALUES(?,?,?,?,?)', [
          channel,
          message,
          JSON.stringify(all.map((i) => i.sequence)),
          Math.min(...all.map((i) => i.post.expiresAt!)),
          Number(invite)
        ])
      }
      this.db.run(
        'UPDATE subscriptions SET count=count+?,last=?,retry=0,error=NULL,attempts=0 WHERE channel=?',
        [b.edit ? 0 : 1, this.now(), channel]
      )
    })()
  }
  fail(s: Subscription, code: number, wait = 0) {
    const delay = code === 403 ? 300000 : Math.min(300000, 2000 * 2 ** Math.min(s.attempts, 8))
    this.db.run(
      'UPDATE subscriptions SET retry=?,error=?,attempts=attempts+1 WHERE channel=? AND revision=?',
      [this.now() + Math.max(wait, delay), code, s.channel, s.revision]
    )
  }
}
