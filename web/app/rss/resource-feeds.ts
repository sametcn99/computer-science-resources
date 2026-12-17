import type { Database } from 'bun:sqlite'
import config from '../../../data/rss/sources.json'
import { inspectionUrl } from '../../../shared/inspection'
import { feedBlocklist } from '../../../shared/rss/blocked-feeds'
import { activePolicy, policyVersion } from '../../../shared/rss/rights'
import { runtime } from '../../../shared/runtime/database'

type FeedStatus = { checked: number | null; success: number | null; failures: number }
type Mapping = FeedStatus & { url: string; endpoint: string }
type ResourceFeed = { checked?: number; success?: number; failures?: number; feed?: string }

const pinned = new Map(config.pins.map((pin) => [pin.url, pin.feedUrl]))
const indexes = new Set(config.pins.filter((pin) => 'datedIndex' in pin).map((pin) => pin.feedUrl))
const catalogOnly = new Set(config.catalogOnly)
const blocked = feedBlocklist(config.blockedFeeds)
const mappings = `SELECT s.url, f.url AS endpoint, f.checked, f.success, f.failures
  FROM sources s JOIN feeds f ON f.url=s.feed`

// Worker success records a parsed feed fetched through public DNS and robots checks.
// Also reject private subscription links that are unsafe to republish verbatim.
function publicEndpoint(value: string) {
  if (!value.startsWith('https://') || value.includes('#')) return
  const url = inspectionUrl(value)
  if (!url || url.href !== value) return
  const sensitive =
    /token|auth$|authorization|pass(wd|phrase)?$|signature|bearer|^(sid|jwt|hash|access|email)$|private/i
  const opaque = /[a-f0-9]{32,}|[a-z0-9]{48,}/i
  for (const [key, param] of url.searchParams)
    if (sensitive.test(key) || opaque.test(key) || opaque.test(param) || param.includes('@')) return
  let path: string
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    return
  }
  if (/\/(?:private|secret|token|auth|signed)(?:[/._-]|$)/i.test(path) || opaque.test(path)) return
  return value
}

function subscriptions(db?: Database) {
  const policy = db && policyVersion(db) ? activePolicy(db) : undefined
  return (url: string, row?: Mapping) => {
    if (catalogOnly.has(url)) return
    const pinnedUrl = pinned.get(url)
    const feed =
      pinnedUrl ??
      (row && (row.success ?? 0) > 0 && row.checked === row.success && row.failures === 0
        ? publicEndpoint(row.endpoint)
        : undefined)
    if (!feed || indexes.has(feed) || blocked(feed)) return
    if (
      policy?.restricted &&
      (policy.excluded(new URL(url).hostname) || policy.excluded(new URL(feed).hostname))
    )
      return
    return feed
  }
}

// The detail page needs just one indexed lookup, not the full directory.
export function subscriptionFeed(url: string, db = runtime()) {
  const row = db?.query<Mapping, [string]>(mappings + ' WHERE s.url=?').get(url)
  return subscriptions(db)(url, row ?? undefined)
}

// Following survives temporary refresh failures. Only the directory needs actual URLs.
export function resourceFeeds(
  db = runtime(),
  mode: 'subscriptions' | 'followable' = 'subscriptions'
) {
  const feeds = new Map<string, ResourceFeed>()
  const resolve = mode === 'subscriptions' ? subscriptions(db) : undefined
  for (const url of pinned.keys()) feeds.set(url, { feed: resolve?.(url) })
  const rows = db?.query<Mapping, []>(mappings)
  if (rows)
    for (const row of rows.iterate()) {
      const { url, checked, success, failures } = row
      if ((success ?? 0) > 0 || feeds.has(url))
        feeds.set(url, {
          checked: checked ?? undefined,
          success: success ?? undefined,
          failures,
          feed: resolve?.(url, row)
        })
    }
  for (const url of catalogOnly) feeds.delete(url)
  return feeds
}
