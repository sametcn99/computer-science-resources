import type { Database } from 'bun:sqlite'
import type { Post } from './posts'

const hour = 3600000
export function countsFor(counters: Database, window: string, now: number) {
  return counters
    .query<
      { article: string; opens: number; detailViews: number; shares: number; saves: number },
      [number, number]
    >(`
        SELECT article,
          sum(CASE WHEN event IN ('open','view') THEN n ELSE 0 END) AS opens,
          sum(CASE WHEN event='view' THEN n ELSE 0 END) AS detailViews,
          sum(CASE WHEN event='share' THEN n ELSE 0 END) AS shares,
          sum(CASE WHEN event='save' THEN n ELSE 0 END) AS saves
        FROM counts WHERE expires>? AND bucket>? GROUP BY article HAVING opens>0`)
    .all(now, Math.floor(now / hour) - (window === '7d' ? 168 : 24))
}

export function* rankedArticles(
  db: Database,
  counts: ReturnType<typeof countsFor>,
  now = Date.now()
) {
  for (const row of db
    .query<{ payload: string; metrics: string; discovered: number }, [string, number]>(`
 SELECT e.payload,e.discovered,k.value metrics FROM json_each(?) k CROSS JOIN rss_events e
 ON json_extract(e.payload,'$.articleId')=json_extract(k.value,'$.article')
 WHERE json_extract(e.payload,'$.expiresAt')>? ORDER BY json_extract(k.value,'$.opens') DESC,json_extract(e.payload,'$.published') DESC,e.sequence DESC`)
    .iterate(JSON.stringify(counts), now)) {
    const post: Post = JSON.parse(row.payload)
    const { opens, detailViews, shares, saves } = JSON.parse(row.metrics)
    yield {
      post: { ...post, opens, detailViews, outboundOpens: opens - detailViews, shares, saves },
      discovered: row.discovered
    }
  }
}
