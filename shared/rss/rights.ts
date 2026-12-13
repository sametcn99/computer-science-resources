import type { Database } from 'bun:sqlite'
import type { Rules } from '../../data/rss-config'
import type { Post } from './posts'
import { signed } from './links'

export type Removal = { kind: 'publisher' | 'article'; target: string }
// A suppression must outlive the article without retaining its plaintext URL.
export const fingerprint = (value: string) => Bun.SHA256.hash(value, 'hex')
export type Policy = Rules['policy'] & { removals: Removal[] }

export function articleIdentity(value: string) {
  const url = new URL(value)
  url.hash = ''
  if (!signed(url))
    for (const key of [...url.searchParams.keys()])
      if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key)
  return url.search ? url.href : url.href.replace(/\/$/, '')
}

export function compilePolicy(config: Policy) {
  const hosts = new Map(
    config.publishers.flatMap((rule) => rule.hosts.map((host) => [host, rule] as const))
  )
  const blocked = new Set(
    config.removals.filter((r) => r.kind === 'publisher').map((r) => r.target)
  )
  const articles = new Set(config.removals.filter((r) => r.kind === 'article').map((r) => r.target))
  const excluded = (host: string) =>
    (blocked.size > 0 && blocked.has(fingerprint(host))) || hosts.get(host)?.mode === 'excluded'
  function apply<
    T extends Pick<Post, 'url' | 'summary' | 'publisherUrl' | 'kind' | 'webOnly'> & {
      source?: { url: string }
    }
  >(post: T, feed?: string): T | undefined {
    if (post.kind === 'resource') return post
    if (!restricted) {
      if (!post.webOnly) return post
      const copy = { ...post }
      delete copy.webOnly
      return copy
    }
    const url = new URL(post.url)
    if (
      articles.size &&
      (articles.has(fingerprint(articleIdentity(post.url))) ||
        (post.publisherUrl && articles.has(fingerprint(articleIdentity(post.publisherUrl)))))
    )
      return
    // A cross-post or aggregator cannot grant rights on the linked publisher's behalf.
    const origins = new Set([url.hostname])
    if (post.source) origins.add(new URL(post.source.url).hostname)
    if (feed) origins.add(new URL(feed).hostname)
    let max = 240
    // Only a feed refresh knows every upstream host. Keep its decision when
    // processing a credited article, which no longer carries the feed URL.
    let share = !!feed || !post.webOnly
    for (const host of origins) {
      if (excluded(host)) return
      const rule = hosts.get(host)
      const mode = rule?.mode ?? config.defaultMode
      if (mode !== 'excerpts') share = false
      max = Math.min(max, mode === 'links-only' ? 0 : (rule?.maxExcerptLength ?? 240))
    }
    const result = { ...post, summary: post.summary.slice(0, max).toWellFormed() }
    if (!share && result.summary) result.webOnly = true
    else delete result.webOnly
    return result
  }
  const restricted =
    config.defaultMode !== 'excerpts' || config.publishers.length > 0 || config.removals.length > 0
  return { apply, excluded, restricted }
}

// Keep reader-only excerpts out of exports and delivery queues.
export function redistribute<T extends Post>(post: T): T {
  if (!post.webOnly || post.kind === 'resource') return post
  const copy = { ...post }
  copy.summary = ''
  delete copy.webOnly
  return copy
}

// Each delivery service owns its private queue. A change of version invalidates
// pre-rendered payloads even when no new article has arrived.
export function policyVersion(db: Database) {
  if (!db.query("SELECT 1 FROM sqlite_master WHERE name='rss_policy'").get()) return
  return db.query<{ version: string }, []>('SELECT version FROM rss_policy WHERE id=1').get()
    ?.version
}
export function activePolicy(db: Database) {
  const row = db.query<{ config: string }, []>('SELECT config FROM rss_policy WHERE id=1').get()
  if (!row) throw Error('Missing RSS publication policy')
  return compilePolicy(JSON.parse(row.config))
}
