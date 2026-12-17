import { inspectionUrl, type Inspection } from '../shared/inspection'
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
export function inspector(read = lookup) {
  const recent = new Map<string, Saved>()
  let bytes = 0
  const size = (entry: Saved) =>
    entry.policy?.rules.reduce((sum, r) => sum + r.pattern.length * 2 + 96, 256) ?? 256
  const active = new Map<string, Promise<Saved>>()
  let start = 0
  let checks = 0
  return async (request: Request) => {
    const fail = (status: number) => new Response(null, { status })
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/inspect') return fail(404)
    const url = inspectionUrl(await request.text())
    if (!url) return fail(400)
    const host = url.hostname
    const db = crawlerDB()
    const now = Date.now()
    if (now - start >= 60000) {
      start = now
      checks = 0
    }
    if (++checks > 60) return fail(429)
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
        if (active.size >= 3) return fail(429)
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
    if (!policy) return fail(503)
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
    return Response.json({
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
    } satisfies Inspection)
  }
}
