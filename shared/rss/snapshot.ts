import { policyVersion, redistribute } from './rights'
import { Database } from 'bun:sqlite'
import { runtime, storage } from '../runtime/database'
import { countsFor, rankedArticles } from './ranking'
import type { Article } from '../connections'

import type { Period } from './schedule'
const snapshots = new Map<Period, { posts: Article[]; expires: number }>()

// Private Connections gets public rankings from its configured origin, without sending filters.
export function cacheRanking(period: Period, posts: Article[], lifetime: number) {
  snapshots.set(period, { posts, expires: Date.now() + lifetime })
}

let generation: string | undefined
export function snapshot(period: Period, now: number) {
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
