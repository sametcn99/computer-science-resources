import type { Database } from 'bun:sqlite'
import { ranking } from './metrics'
import { normalize } from '../../../shared/search'
import type { Post } from '../../../shared/rss/posts'
import { json } from '../search-db/common'
import { groupedLength } from '../../../shared/source-runs'

export function ranked(
  db: Database,
  window: string,
  version: string,
  mode: string,
  term: string,
  sources: string[],
  topics: string[],
  since: string,
  after: number,
  limit: number,
  stacked: boolean
) {
  const words = normalize(term).split(' ')
  const rows: Post[] = []
  for (const row of db
    .query<{ payload: string; metrics: string }, [string, number]>(`
 SELECT e.payload,k.value metrics FROM json_each(?) k CROSS JOIN rss_events e
 ON json_extract(e.payload,'$.articleId')=json_extract(k.value,'$.article')
 WHERE json_extract(e.payload,'$.expiresAt')>? ORDER BY json_extract(k.value,'$.opens') DESC,json_extract(e.payload,'$.published') DESC,e.sequence DESC`)
    .iterate(JSON.stringify(ranking(window)), Date.now())) {
    const post: Post = JSON.parse(row.payload)
    if (
      (sources.length && !sources.includes(post.source.url)) ||
      (topics.length && !topics.includes(post.source.topic)) ||
      (since && (post.published ?? '') < since)
    )
      continue
    if (term) {
      const text = normalize(
        [post.title, post.summary, post.source.name, post.source.topic].join(' ')
      )
      if (!words.every((word) => text.includes(word))) continue
    }
    const { opens, detailViews, shares, saves } = JSON.parse(row.metrics)
    rows.push({ ...post, opens, detailViews, outboundOpens: opens - detailViews, shares, saves })
  }
  if (mode === 'keys') return json(rows.map((p, i) => [i + 1, p.url, p.source.url]))
  const take = stacked ? groupedLength(rows.slice(after), limit, (p) => p.source.url) : limit
  return json({
    version,
    total: rows.length,
    rows: rows.slice(after, after + take),
    next: after + take < rows.length ? after + take : null
  })
}
