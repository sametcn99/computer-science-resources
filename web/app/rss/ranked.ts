import { redistribute } from '../../../shared/rss/rights'
import { rankedArticles } from '../../../shared/rss/ranking'
import type { Database } from 'bun:sqlite'
import { ranking } from './metrics'
import { normalize } from '../../../shared/search'
import { matchesTopic, type Post } from '../../../shared/rss/posts'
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
  stacked: boolean,
  reader = false
) {
  const words = normalize(term).split(' ')
  const rows: Post[] = []
  for (const { post } of rankedArticles(db, ranking(window))) {
    if (
      (sources.length && !sources.includes(post.source.url)) ||
      !matchesTopic(topics, post.source) ||
      (since && (post.published ?? '') < since)
    )
      continue
    if (term) {
      const text = normalize(
        [post.title, post.summary, post.source.name, post.source.topic].join(' ')
      )
      if (!words.every((word) => text.includes(word))) continue
    }
    rows.push(reader ? post : redistribute(post))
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
