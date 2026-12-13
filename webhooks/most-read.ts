import { policyVersion, redistribute } from '../shared/rss/rights'
import { Database } from 'bun:sqlite'
import { runtime, storage } from '../shared/runtime/database'
import { countsFor, rankedArticles } from '../shared/rss/ranking'
import { matches, type Article, type Config } from '../shared/connections'

export type Period = Exclude<Config['mostRead'], ''>
const snapshots = new Map<Period, { posts: Article[]; expires: number }>()

// Private Connections gets public rankings from its configured origin, without sending filters.
export function cacheRanking(period: Period, posts: Article[], lifetime: number) {
  snapshots.set(period, { posts, expires: Date.now() + lifetime })
}

let generation: string | undefined
function snapshot(period: Period, now: number) {
  {
    const source = runtime()
    const version = source && policyVersion(source)
    if (version !== generation) {
      if (generation) snapshots.clear()
      generation = version
    }
  }
  const cached = snapshots.get(period)
  if (cached && cached.expires > now) return cached.posts
  if (Bun.env.PRIVATE_RUNTIME) return
  const source = runtime()
  if (!source) return
  const path = Bun.env.CSBUDDY_OUTBOUND_DB ?? storage + '/outbound.sqlite'
  try {
    const counters = new Database(path, { readonly: true })
    try {
      const counts = countsFor(counters, period, now)
      const posts = Array.from(rankedArticles(source, counts, now), ({ post, discovered }) => ({
        ...redistribute(post),
        discoveredAt: new Date(discovered).toISOString()
      }))
      cacheRanking(period, posts, 30000)
      return posts
    } finally {
      counters.close()
    }
  } catch {
    // The app may still be initializing the counters. Retry without consuming a digest.
    return
  }
}

export function mostRead(c: Config, limit: number) {
  const now = Date.now()
  if (!c.mostRead) return
  const posts = snapshot(c.mostRead, now)
  if (!posts) return
  const result: Article[] = []
  for (const post of posts) {
    if (matches(c, post, now)) result.push(post)
    if (result.length >= limit) break
  }
  return result
}
