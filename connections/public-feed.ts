import { Database } from 'bun:sqlite'
import { z } from 'zod'
const post = z.object({
  url: z.url().max(4096),
  title: z.string(),
  summary: z.string(),
  published: z.string().nullable(),
  source: z.object({ name: z.string(), topic: z.string(), url: z.string() })
})
export function publicFeed(root: string, origin: string) {
  const db = new Database(root + '/csbuddy.sqlite')
  db.run(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS rss_events(sequence INTEGER PRIMARY KEY AUTOINCREMENT,url TEXT UNIQUE,payload TEXT,discovered INTEGER);
 CREATE TABLE IF NOT EXISTS publications(slot INTEGER PRIMARY KEY, version TEXT,manifest TEXT);
 CREATE VIEW IF NOT EXISTS articles AS SELECT sequence id,payload FROM rss_events;
 DROP VIEW IF EXISTS positions; CREATE VIEW positions AS SELECT -sequence id,sequence article,1 slot FROM rss_events;`)
  async function read(path: string) {
    const response = await fetch(origin + path, {
      redirect: 'error',
      signal: AbortSignal.timeout(30000)
    })
    if (!response.ok) throw Error('RSS unavailable')
    return response.json()
  }
  async function refresh() {
    db.run(
      "DELETE FROM rss_events WHERE json_extract(payload,'$.published') IS NULL OR json_extract(payload,'$.published')<=?",
      [new Date(Date.now() - 2592000000).toISOString()]
    )
    const last = db.query<{ version: string }, []>('SELECT version FROM publications').get()
    const page = await read('/api/v1/rss/events' + (last ? '?after=' + last.version : ''))
    const reset = !last || page.reset
    const records = reset
      ? (await read('/rss/posts.json')).reverse().map((payload: unknown) => ({
          payload,
          discovered: Date.now()
        }))
      : page.events
    if (!reset && !records.length) return
    db.transaction(() => {
      const insert = db.query(
        'INSERT OR IGNORE INTO rss_events(url,payload,discovered) VALUES(?,?,?)'
      )
      for (const record of records) {
        const value = post.safeParse(record.payload)
        if (value.success && Date.parse(value.data.published ?? '') > Date.now() - 2592000000)
          insert.run(value.data.url, JSON.stringify(value.data), record.discovered)
      }

      db.run('INSERT OR REPLACE INTO publications VALUES(1,?,?)', [
        String(reset ? page.latest : records.at(-1).sequence),
        JSON.stringify({ updated: new Date().toISOString() })
      ])
    })()
  }
  return {
    refresh,
    posts: () =>
      db
        .query<{ payload: string }, []>(
          'SELECT payload FROM rss_events ORDER BY sequence DESC LIMIT 500'
        )
        .all()
        .map((r) => JSON.parse(r.payload))
  }
}
