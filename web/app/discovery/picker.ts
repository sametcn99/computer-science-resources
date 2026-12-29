import { type Post, matchesTopic } from '../../../shared/rss/posts'
import { articleIdentity } from '../../../shared/rss/links'
import type { Settings } from '../profile/local'
import type { Filters } from '../rss/filters'
import { normalize } from '../../../shared/search'
import { visibility } from './library'

export function eligibleArticle(
  prefs: Settings,
  read: string[],
  recent: string[],
  now = Date.now()
) {
  const skip = new Set([...read, ...prefs.queue.map((r) => r.url), ...recent].map(articleIdentity))
  const filter = visibility(prefs, now)
  return (p: Post) =>
    !p.kind &&
    (!p.expiresAt || p.expiresAt > now) &&
    !skip.has(articleIdentity(p.url)) &&
    filter.visible(p)
}

export function sampleArticle(rows: Post[], eligible: (p: Post) => boolean, random = Math.random) {
  const pools = new Map<string, Post[]>()
  for (const p of rows) {
    if (!eligible(p)) continue
    const pool = pools.get(p.source.url)
    if (pool) pool.push(p)
    else pools.set(p.source.url, [p])
  }
  if (!pools.size) return
  const pool = [...pools.values()][Math.floor(random() * pools.size)]
  return pool[Math.floor(random() * pool.length)]
}

export function filterSaved(rows: Post[], filters: Filters, since: string) {
  const terms = normalize(filters.query).split(' ')
  return rows.filter((p) => {
    if (!matchesTopic(filters.topics, p.source)) return false
    if (filters.sources.length && !filters.sources.includes(p.source.url)) return false
    if (since && (!p.published || p.published < since)) return false
    const text = normalize([p.title, p.summary, p.source.name, p.source.topic].join(' '))
    return terms.every((term) => text.includes(term))
  })
}
