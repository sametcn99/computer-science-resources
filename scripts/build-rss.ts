import { hackerNews } from './hacker-news'
import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import type { Source } from '../app/rss/posts'
import { catalogSources, jobsByHost, seedPath, singleHost } from './rss-sources'
import { discoverFeed } from './rss'

export async function buildSeed(
  path: string,
  rows: Source[],
  seconds: number,
  discover = discoverFeed
) {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 86400)
    throw Error('RSS_BUILD_SECONDS must be an integer from 0 to 86400')
  const db = new Database(path, { create: true })
  try {
    db.run(
      'CREATE TABLE IF NOT EXISTS sources(url TEXT PRIMARY KEY,metadata TEXT NOT NULL,position INTEGER NOT NULL,feed TEXT,checked INTEGER NOT NULL DEFAULT 0)'
    )
    db.transaction(() => {
      db.run('UPDATE sources SET position=-1')
      for (const [position, row] of rows.entries())
        db.query(
          'INSERT INTO sources(url,metadata,position) VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET metadata=excluded.metadata,position=excluded.position'
        ).run(row.url, JSON.stringify(row), position)
      db.run('DELETE FROM sources WHERE position=-1')
      for (const [url, feed] of hackerNews)
        db.query('UPDATE sources SET feed=?,checked=? WHERE url=?').run(feed, Date.now(), url)
    })()
    const now = Date.now()
    const pending = db
      .query<{ url: string }, [number]>(
        'SELECT url FROM sources WHERE checked<? ORDER BY checked,position'
      )
      .all(now - 7 * 86400000)
    let checked = 0
    if (seconds && pending.length) {
      const signal = AbortSignal.timeout(seconds * 1000)
      const single = singleHost(rows)
      const { enqueue, run } = jobsByHost()
      for (const { url } of pending)
        enqueue(url, async () => {
          const found = await discover(url, single(url), signal)
          if (signal.aborted && !found) return
          db.query('UPDATE sources SET feed=coalesce(?,feed),checked=? WHERE url=?').run(
            found?.link ?? null,
            now,
            url
          )
          checked++
        })
      await run(12, signal)
    }
    return {
      ...db
        .query<{ sources: number; mapped: number; feeds: number }, []>(
          'SELECT count(*) AS sources,count(feed) AS mapped,count(DISTINCT feed) AS feeds FROM sources'
        )
        .get(),
      checked
    }
  } finally {
    db.close()
  }
}

if (import.meta.main) {
  mkdirSync('.search', { recursive: true })
  console.log(
    'RSS build',
    await buildSeed(seedPath, await catalogSources(), Number(Bun.env.RSS_BUILD_SECONDS ?? 30))
  )
}
