import { schemas } from '../data/rss-config'
import { compilePolicy, redistribute, policyVersion, fingerprint } from '../shared/rss/rights'
import { cacheRanking, type Period } from '../webhooks/most-read'
import type { Article } from '../shared/connections'
import { Database } from 'bun:sqlite'
import { z } from 'zod'
const rights = schemas.rights.extend({
  removals: z.array(
    z.strictObject({
      kind: z.enum(['article', 'publisher']),
      target: z.string().regex(/^[0-9a-f]{64}$/)
    })
  )
})
const post = z.object({
  kind: z.literal('resource').optional(),
  url: z.url().max(4096),
  title: z.string(),
  summary: z.string(),
  author: z.string().max(120).optional(),
  published: z.string().nullable(),
  source: z.object({ name: z.string(), topic: z.string(), url: z.string() })
})
const rankedPost = post.extend({
  opens: z.int().positive(),
  expiresAt: z.int().positive(),
  articleId: z.string(),
  shares: z.int().optional(),
  saves: z.int().optional(),
  detailViews: z.int().optional(),
  outboundOpens: z.int().optional()
})
export function publicFeed(root: string, origin: string) {
  const db = new Database(root + '/csbuddy.sqlite')
  db.run(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS rss_policy(id INTEGER PRIMARY KEY,version TEXT,config TEXT);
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
  const loading = new Map<Period, Promise<Article[]>>()
  async function load(period: Period) {
    const posts = new Map<string, Article>()
    let after = 0
    const discoveredAt = new Date().toISOString()
    // Only request public, unfiltered pages. All selection happens on this device.
    while (true) {
      const page = await read('/rss/most-read.json?window=' + period + '&after=' + after)
      for (const row of z.array(rankedPost).parse(page.rows)) {
        if (row.expiresAt > Date.now() && !posts.has(row.url))
          posts.set(row.url, { ...row, discoveredAt })
      }
      if (page.next === null) break
      if (!Number.isSafeInteger(page.next) || page.next <= after || page.next > page.total)
        throw Error('Invalid ranking cursor')
      after = page.next
    }
    const rows = Array.from(posts.values())
    cacheRanking(period, rows, 90000)
    return rows.slice(0, 24)
  }
  function ranking(period: Period) {
    const current = loading.get(period)
    if (current) return current
    const request = load(period).finally(() => loading.delete(period))
    loading.set(period, request)
    return request
  }
  async function refresh() {
    db.run(
      "DELETE FROM rss_events WHERE json_extract(payload,'$.published') IS NULL OR json_extract(payload,'$.published')<=?",
      [new Date(Date.now() - 2592000000).toISOString()]
    )
    const last = db.query<{ version: string }, []>('SELECT version FROM publications').get()
    const page = await read(
      '/api/v1/rss/events?policy=' +
        (policyVersion(db) ?? 'initial') +
        (last ? '&after=' + last.version : '')
    )
    const policy = page.policy && rights.parse(page.policy)
    const reset = !last || page.reset
    const records = reset
      ? (await read('/rss/posts.json')).reverse().map((payload: unknown) => ({
          payload,
          discovered: Date.now()
        }))
      : page.events
    if (!reset && !records.length && !policy) return
    db.transaction(() => {
      if (policy) {
        const config = JSON.stringify(policy)
        const rules = compilePolicy(policy)
        for (const row of db
          .query<{ url: string; payload: string }, []>('SELECT url,payload FROM rss_events')
          .all()) {
          const article = rules.apply(JSON.parse(row.payload) as Article)
          if (!article) db.run('DELETE FROM rss_events WHERE url=?', [row.url])
          else
            db.run('UPDATE rss_events SET payload=? WHERE url=?', [
              JSON.stringify(redistribute(article)),
              row.url
            ])
        }
        db.run('INSERT OR REPLACE INTO rss_policy VALUES(1,?,?)', [fingerprint(config), config])
      }
      const insert = db.query(
        'INSERT OR IGNORE INTO rss_events(url,payload,discovered) VALUES(?,?,?)'
      )
      for (const record of records) {
        const value = post.safeParse(record.payload)
        if (value.success && Date.parse(value.data.published ?? '') > Date.now() - 2592000000)
          insert.run(value.data.url, JSON.stringify(value.data), record.discovered)
      }

      db.run('INSERT OR REPLACE INTO publications VALUES(1,?,?)', [
        String(reset ? page.latest : (records.at(-1)?.sequence ?? last?.version)),
        JSON.stringify({ updated: new Date().toISOString() })
      ])
    })()
  }
  return {
    refresh,
    ranking,
    posts: () =>
      db
        .query<{ payload: string }, []>(
          'SELECT payload FROM rss_events ORDER BY sequence DESC LIMIT 500'
        )
        .all()
        .map((r) => JSON.parse(r.payload))
  }
}
