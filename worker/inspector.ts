import { findFeeds, type Probe } from './inspect-feeds'
import { inspectionUrl, type Inspection, type Discovery } from '../shared/inspection'
import { publicDestination } from '../shared/public-destination'
import { crawlerDB } from './crawler-state'
import { readRobots } from './download'
import { allowed, matchingRule, parseRobots, refreshRobots, type Robots } from './robots'
import { rules } from './rss/rules'
import { fingerprint } from '../shared/rss/rights'

async function lookup(url: URL) {
  const address = await publicDestination(url, AbortSignal.timeout(4000))
  return parseRobots(await readRobots(url, address, true))
}

type Saved = { policy: Robots | null; expires: number; checked: number; synced: boolean }
class Busy extends Error {}
export function inspector(read = lookup, probe?: Probe) {
  const recent = new Map<string, Saved>()
  let bytes = 0
  const size = (entry: Saved) =>
    entry.policy?.rules.reduce((sum, r) => sum + r.pattern.length * 2 + 96, 256) ?? 256
  const active = new Map<string, Promise<Saved>>()
  let start = 0
  let checks = 0
  async function review(url: URL): Promise<Inspection> {
    const host = url.hostname
    const db = crawlerDB()
    const now = Date.now()
    // The caller supplies a URL only. Persist publisher rules only for hosts
    // already present in the catalog or in an active feed mapping.
    const registered = !!db
      ?.query(`
      SELECT 1 FROM sources WHERE url IN (?1,?2) OR url GLOB ?3 OR url GLOB ?4 OR feed = ?1 OR feed GLOB ?3
      UNION ALL SELECT 1 FROM resource_dates WHERE url IN (?1,?2) OR url GLOB ?3 OR url GLOB ?4 LIMIT 1
    `)
      .get(url.origin, 'http://' + host, url.origin + '/*', 'http://' + host + '/*')
    const cached = recent.get(host)
    const reuse =
      cached && cached.synced === registered && cached.expires > now && now - cached.checked < 60000
    let saved: Saved
    if (reuse) saved = cached
    else {
      let task = active.get(host)
      if (!task) {
        if (active.size >= 3) throw new Busy()
        const fetchRules = () => read(new URL('/robots.txt', url))
        task = (async () => {
          try {
            if (registered) {
              const policy = await refreshRobots(url, fetchRules)
              return { policy, expires: policy.expires, checked: Date.now(), synced: true }
            }
            const policy = await fetchRules()
            return { policy, expires: Date.now() + 60000, checked: Date.now(), synced: false }
          } catch {
            return {
              policy: null,
              expires: Date.now() + 60000,
              checked: Date.now(),
              synced: registered
            }
          }
        })().finally(() => active.delete(host))
        active.set(host, task)
      }
      saved = await task
      if (recent.get(host) !== saved) {
        const previous = recent.get(host)
        if (previous) bytes -= size(previous)
        recent.delete(host)
        recent.set(host, saved)
        bytes += size(saved)
        while (recent.size > 64 || bytes > 8 * 1024 * 1024) {
          const oldest = recent.keys().next().value!
          bytes -= size(recent.get(oldest)!)
          recent.delete(oldest)
        }
      }
    }
    const policy = saved.policy
    if (!policy) throw Error('Rules unavailable')
    const publisher = rules.policy.publishers.find((p) => p.hosts.includes(host))
    const excluded =
      publisher?.mode === 'excluded' ||
      rules.blocked(url.href) ||
      rules.catalogOnly.has(url.href) ||
      !!db
        ?.query("SELECT 1 FROM rss_removals WHERE kind='publisher' AND target=?")
        .get(fingerprint(host))
    const match = matchingRule(url, policy)
    const label = (rule: Robots['rules'][number]) =>
      (rule.allow ? 'Allow: ' : 'Disallow: ') +
      (rule.pattern.length > 240 ? rule.pattern.slice(0, 240) + '…' : rule.pattern)
    return {
      synced: saved.synced,
      checked: saved.checked,
      excluded,
      rssOptOut: !policy.rss,
      previewOptOut: !policy.previews,
      rss: !excluded && allowed(url, policy, 'discovery'),
      previews: allowed(url, policy, false),
      links: policy.links || publisher?.mode === 'links-only',
      delay: Math.max(2000, policy.delay),
      match: match ? label(match) : null,
      paths: policy.rules.slice(0, 24).map(label),
      total: policy.rules.length,
      expires: saved.expires
    }
  }

  const searches = new Map<string, Promise<Discovery>>()
  const results = new Map<string, { expires: number; value: Discovery }>()
  return async (request: Request) => {
    const fail = (status: number) => new Response(null, { status })
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/inspect') return fail(404)
    const url = inspectionUrl(await request.text())
    if (!url) return fail(400)
    const now = Date.now()
    if (now - start >= 60000) {
      start = now
      checks = 0
    }
    if (++checks > 60) return fail(429)

    let info: Inspection
    try {
      info = await review(url)
    } catch (error) {
      return fail(error instanceof Busy ? 429 : 503)
    }
    if (request.headers.get('x-discover-feeds') === '1') {
      const cached = results.get(url.href)
      if (!info.rss) info.discovery = { state: 'blocked', feeds: [] }
      else if (cached && cached.expires > now) info.discovery = cached.value
      else {
        let task = searches.get(url.href)
        if (!task && searches.size < 3) {
          const timeout = AbortSignal.timeout(Math.max(1, 20000 - (Date.now() - now)))
          task = findFeeds(url, review, timeout, probe).finally(() => searches.delete(url.href))
          searches.set(url.href, task)
        }
        if (task) {
          info.discovery = await task
          results.set(url.href, {
            expires: Math.min(now + 60000, info.checked + 60000),
            value: info.discovery
          })
          if (results.size > 60) results.delete(results.keys().next().value!)
        } else info.discovery = { state: 'busy', feeds: [] }
      }
    }
    return Response.json(info)
  }
}
