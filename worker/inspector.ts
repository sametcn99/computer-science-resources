import { inspectionUrl, type Inspection } from '../shared/inspection'
import { publicDestination } from '../shared/public-destination'
import { crawlerDB } from './crawler-state'
import { readRobots } from './download'
import { allowed, matchingRule, parseRobots, type Robots } from './robots'
import { rules } from './rss/rules'
import { fingerprint } from '../shared/rss/rights'

async function lookup(url: URL) {
  const address = await publicDestination(url, AbortSignal.timeout(4000))
  return parseRobots(await readRobots(url, address, true))
}

type Saved = { policy: Robots | null; expires: number }
export function inspector(read = lookup) {
  const recent = new Map<string, Saved>()
  const active = new Set<string>()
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
    const stored = db
      ?.query<{ policy: string; expires: number }, [string, number]>(
        'SELECT policy,expires FROM crawler_rules WHERE host=? AND expires>?'
      )
      .get(host, now)
    let saved: Saved | undefined = stored
      ? { policy: JSON.parse(stored.policy), expires: stored.expires }
      : recent.get(host)
    if (!saved || saved.expires <= now) {
      if (active.size >= 3 || active.has(host)) return fail(429)
      active.add(host)
      // Keep user-initiated checks out of the publisher preference and feed tables.
      try {
        saved = { policy: await read(new URL('/robots.txt', url)), expires: Date.now() + 300000 }
      } catch {
        saved = { policy: null, expires: Date.now() + 60000 }
      } finally {
        active.delete(host)
      }
      recent.set(host, saved)
      if (recent.size > 32) recent.delete(recent.keys().next().value!)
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
