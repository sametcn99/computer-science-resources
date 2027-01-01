import { article } from '../rss/article'
import { counters } from '../rss/metrics'
import { byPath, categoryNames } from './input'
import { local, hour, day } from './store'
import { detailKeys, deliveryStates, redirectStates, type Summary, type Rank } from './schema'
import type { Database } from 'bun:sqlite'

export const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export function period(q: URLSearchParams, now: number) {
  const today = Math.floor(now / day) * day
  const to = q.get('to') ?? iso(today),
    from = q.get('from') ?? iso(today - 6 * day)
  const first = Date.parse(from),
    last = Date.parse(to)
  if (
    !Number.isFinite(first) ||
    !Number.isFinite(last) ||
    iso(first) !== from ||
    iso(last) !== to ||
    last > today ||
    first > last ||
    first < today - 89 * day ||
    Array.from(q.keys()).some((k) => !['from', 'to'].includes(k) || q.getAll(k).length !== 1)
  )
    return
  return { from, to, first, end: last + day }
}
type Window = NonNullable<ReturnType<typeof period>>
export function aggregate(range: Window, now: number, dbs: Database[], compare = true): Summary {
  const { first, end, from, to } = range
  const daily = Array.from({ length: (end - first) / day }, (_, i) => ({
    day: iso(first + i * day),
    views: 0,
    clicks: 0,
    redirects: 0,
    html: 0,
    documents: 0
  }))
  const hourly =
    first + day === end
      ? Array.from({ length: Math.min(24, Math.floor((now - first) / hour) + 1) }, (_, i) => ({
          day: new Date(first + i * hour).toISOString(),
          views: 0,
          clicks: 0,
          redirects: 0,
          html: 0,
          documents: 0
        }))
      : []
  const groups = new Map<string, Map<string, number>>()
  const delivery: Summary['delivery'] = {
    accepted: 0,
    duplicate: 0,
    filtered: 0,
    rejected: 0,
    limited: 0,
    failed: 0
  }
  const redirects: Summary['redirects'] = { counted: 0, automatic: 0, unverified: 0, error: 0 }
  const details = Object.fromEntries(detailKeys.map((k) => [k, 0])) as Summary['details']
  let detailsSince = 0
  let qualitySince = 0
  let live = 0,
    views = 0,
    clicks = 0,
    publisherSince = 0,
    publisherRedirects = 0,
    legacyRedirects = 0,
    since = 0
  for (const db of dbs) {
    since = Math.max(
      since,
      db.query<{ since: number }, []>('SELECT since FROM metric_start').get()!.since
    )
    publisherSince = Math.max(
      publisherSince,
      db.query<{ since: number }, []>('SELECT since FROM metric_publisher_start').get()!.since
    )
    detailsSince = Math.max(
      detailsSince,
      db.query<{ since: number }, []>('SELECT since FROM metric_details_start').get()!.since
    )
    qualitySince = Math.max(
      qualitySince,
      db.query<{ since: number }, []>('SELECT since FROM metric_quality_start').get()!.since
    )
    for (const { state, n } of db
      .query<{ state: string; n: number }, [number, number]>(
        "SELECT state,sum(n) n FROM metric_health WHERE bucket>=? AND bucket<? AND state LIKE 'v2.%' GROUP BY state"
      )
      .all(first / hour, end / hour)) {
      for (const k of detailKeys) if (state === 'v2.' + k) details[k] += n
      for (const k of deliveryStates) if (state === 'v2.' + k) delivery[k] += n
      for (const k of redirectStates) if (state === 'v2.' + k) redirects[k] += n
    }
    live += db
      .query<{ n: number }, [number]>(
        'SELECT coalesce(sum(n),0) n FROM metric_live WHERE minute>=?'
      )
      .get(Math.floor(now / 60000) - 4)!.n
    for (const row of db
      .query<{ bucket: number; n: number; metric: string; label: string }, [number, number]>(
        // Tool usage feeds internal recommendations only. Never publish per-tool totals.
        "SELECT bucket,n,metric,label FROM metric_hourly WHERE bucket>=? AND bucket<? AND metric <> 'tool_used'"
      )
      .iterate(first / hour, end / hour)) {
      const { bucket, n } = row
      let { metric, label } = row
      // Before the split, these labels came exclusively from GET redirects.
      // Classify by label so mixed hours and older replicas stay unambiguous.
      if (metric === 'clicks' && ['RSS detail', 'RSS telegram', 'RSS discord'].includes(label)) {
        metric = 'publisher_redirects'
        label = label === 'RSS detail' ? 'legacy' : label.slice(4)
        legacyRedirects += n
      }
      if (metric === 'events' && label === 'rss_open') label = 'legacy_rss_actions'
      const index = Math.floor((bucket * hour - first) / day)
      if (metric === 'coverage' && (label === 'html' || label === 'documents')) {
        daily[index][label] += n
        const point = hourly[bucket - first / hour]
        if (point) point[label] += n
      }
      if (metric === 'views') {
        daily[index].views += n
        if (hourly.length && hourly[bucket - first / hour]) hourly[bucket - first / hour].views += n
        views += n
      }
      if (metric === 'publisher_redirects') {
        daily[index].redirects += n
        const point = hourly[bucket - first / hour]
        if (point) point.redirects += n
        publisherRedirects += n
      }
      if (metric === 'clicks') {
        daily[index].clicks += n
        if (hourly.length && hourly[bucket - first / hour])
          hourly[bucket - first / hour].clicks += n
        clicks += n
      }
      const group = groups.get(metric) ?? new Map<string, number>()
      group.set(label, (group.get(label) ?? 0) + n)
      groups.set(metric, group)
    }
  }
  const lists: Record<string, Rank[]> = {}
  for (const [key, group] of groups) {
    if (key === 'coverage') continue
    const rows: Rank[] = []
    const threshold = [
      'countries',
      'devices',
      'systems',
      'browsers',
      'traffic',
      'campaigns',
      'events',
      'duration',
      'depth',
      'requests'
    ].includes(key)
      ? 5
      : 1
    for (const [label, n] of group) {
      if (n < threshold) continue
      if (['resources', 'outbound', 'opened'].includes(key)) {
        const r = byPath.get(label)
        if (r) rows.push({ label: r.name, href: label, n })
      } else if (key === 'categories') {
        rows.push({ label: categoryNames.get(label) ?? label, n })
      } else rows.push({ label: label.replaceAll('_', ' '), n })
    }
    lists[key] = rows.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).slice(0, 10)
  }
  const prevStart = 2 * first - end
  const previous =
    compare && since <= prevStart && end <= now && prevStart >= now - 90 * day
      ? aggregate(
          { first: prevStart, end: first, from: iso(prevStart), to: iso(first - day) },
          now,
          dbs,
          false
        )
      : null
  const activity = (metric: string) => ({
    credited: groups.get(metric)?.get('credited') ?? 0,
    repeat: groups.get(metric)?.get('repeat') ?? 0
  })
  const events = groups.get('events')
  const empty = events?.get('search_empty') ?? 0
  return {
    from,
    to,
    daily,
    hourly,
    views,
    clicks,
    lists,
    since,
    asOf: now,
    live,
    searches: empty + (events?.get('search') ?? 0),
    empty,
    qualitySince,
    details,
    detailsSince,
    spa: groups.get('navigation')?.get('Site navigation') ?? 0,
    delivery,
    redirects,
    html: groups.get('coverage')?.get('html') ?? 0,
    documents: groups.get('coverage')?.get('documents') ?? 0,
    publisherSince,
    publisherRedirects,
    legacyRedirects,
    websiteOpens: activity('rss_activity'),
    socialOpens: activity('social_activity'),
    measuredRssViews: groups.get('coverage')?.get('publisherArticleViews') ?? 0,
    measuredRssClicks: groups.get('clicks')?.get('RSS publisher') ?? 0,
    rssViews: groups.get('views')?.get('RSS articles') ?? 0,
    rssClicks: groups.get('clicks')?.get('RSS publisher') ?? 0,
    previous: previous
      ? {
          views: previous.views,
          clicks: previous.clicks,
          searches: previous.searches,
          empty: previous.empty,
          top: previous.lists.resources?.[0]
        }
      : null
  }
}
const cache = new Map<string, Summary>()
export function summary(range: Window, now: number) {
  const key = range.from + range.to
  const cached = cache.get(key)
  const rss = counters()
  const result =
    cached &&
    now - cached.asOf < 4000 &&
    Math.floor(now / 60000) === Math.floor(cached.asOf / 60000)
      ? cached
      : aggregate(range, now, [local(), rss])
  if (result !== cached) {
    if (cache.size >= 24) cache.clear()
    cache.set(key, result)
  }
  const posts: Rank[] = []
  for (const r of rss
    .query<{ article: string; n: number }, [number, number, number]>(
      `SELECT article,sum(n) n FROM counts WHERE event='view' AND via='native' AND bucket>=? AND bucket<? AND expires>? GROUP BY article ORDER BY n DESC,article LIMIT 10`
    )
    .all(range.first / hour, range.end / hour, now)) {
    const post = article(r.article)
    if (post) posts.push({ label: post.title, href: '/rss/post/' + r.article, n: r.n })
  }
  return { ...result, lists: { ...result.lists, posts } }
}
