'use server'
import { inspectionUrl, type Inspection } from '../../../shared/inspection'
import { runtime } from '../../../shared/runtime/database'
import { pins } from '../../../data/rss/sources.json'
import { all } from '../catalog'
import { origin, repo, resourcePath, type Entry } from '../shared'

const site = (url: URL) => url.hostname.replace(/^www\./, '')
const details = new Map<string, Entry>()
const index = new Map<string, Entry[]>()
for (const entry of all) {
  details.set(resourcePath(entry), entry)
  details.set('/resource/' + entry.slug, entry)
  const host = site(new URL(entry.url))
  const rows = index.get(host) ?? []
  rows.push(entry)
  index.set(host, rows)
}
function identity(url: URL) {
  return url.pathname.replace(/\/$/, '') + url.search
}
function link(row: Entry) {
  return {
    topic: [row.topic, row.subtopic].filter(Boolean).join(' / '),
    name: row.name,
    url: row.url,
    path: resourcePath(row)
  }
}
export async function inspect(input: string) {
  const submitted = inspectionUrl(input)
  const detail =
    submitted && (submitted.origin === origin || submitted.origin === 'https://csbuddy.dev')
      ? details.get(submitted.pathname.replace(/\/$/, ''))
      : undefined
  const url = detail ? inspectionUrl(detail.url) : submitted
  if (!url)
    return {
      error: 'Enter a public HTTPS address without passwords, private tokens or custom ports.'
    }
  const rows = index.get(site(url)) ?? []
  const direct =
    detail ??
    rows.find((row) => identity(inspectionUrl(row.url) ?? new URL(row.url)) === identity(url))
  const db = runtime()
  const source = db
    ?.query<{ url: string }, [string]>('SELECT url FROM sources WHERE feed=? LIMIT 1')
    .get(url.href)
  const feedPage = source?.url ?? pins.find((pin) => pin.feedUrl === url.href)?.url
  const feed = feedPage ? all.find((row) => row.url === feedPage) : undefined
  // Distinguish a listed section from another page on the same site.
  const parent = rows
    .filter((row) => {
      const page = new URL(row.url)
      const path = page.pathname.replace(/\/$/, '')
      return path && !page.search && (url.pathname === path || url.pathname.startsWith(path + '/'))
    })
    .sort((a, b) => b.url.length - a.url.length)[0]
  const entry = direct ?? feed ?? parent ?? rows[0]
  const siteMatch = !!entry && !direct && !feed
  const covered = !!entry && (!siteMatch || !!parent || (url.pathname === '/' && !url.search))

  const mapped =
    entry &&
    db
      ?.query<
        {
          feed: string | null
          checked: number | null
          success: number | null
          failures: number | null
        },
        [string]
      >(
        'SELECT s.feed,f.checked,f.success,f.failures FROM sources s LEFT JOIN feeds f ON f.url=s.feed WHERE s.url=?'
      )
      .get(entry.url)
  // Only expose feed URLs that are already in the public editorial configuration.
  const pin = entry
    ? pins.find((row) => row.url === entry.url && (!mapped || mapped.feed === row.feedUrl))
    : undefined
  const related = rows.filter((row) => row !== entry)
  // Only follow the worker's own mapping for a matching resource. Never
  // refresh an arbitrary sibling's feed just because it shares this site.
  const matched = covered && (!siteMatch || !!parent || rows.length === 1)
  const connected = !!mapped?.feed && matched
  const endpoint = connected ? inspectionUrl(mapped?.feed) : undefined
  const listed = matched && entry ? inspectionUrl(entry.url) : undefined
  const check = lookup(url, true)
  const [page, feedCheck] = await Promise.all([
    check,
    endpoint ? (endpoint.href === url.href ? check : lookup(endpoint)) : undefined,
    listed && listed.origin !== url.origin && listed.origin !== endpoint?.origin
      ? lookup(listed)
      : undefined
  ])
  const { policy, busy } = page
  return {
    url: url.href,
    host: site(url),
    siteMatch,
    entry: entry ? link(entry) : null,
    feedMatch: !!feed && !direct,
    feedAccess: connected
      ? feedCheck?.policy?.synced
        ? feedCheck.policy.rss
          ? 'allowed'
          : 'blocked'
        : 'unknown'
      : null,
    feedStatus: mapped?.feed
      ? { checked: mapped.checked, success: mapped.success, failures: mapped.failures }
      : null,
    feedUrl: pin ? inspectionUrl(pin.feedUrl)?.href : null,
    isIndex: !!pin && ('datedIndex' in pin || 'sectionIndex' in pin),
    mapped: mapped ? !!mapped.feed : null,
    related: related.slice(0, 4).map(link),
    count: related.length,
    policy,
    busy,
    suggest:
      !covered && policy?.rss
        ? repo + '/issues/new?' + new URLSearchParams({ template: 'resource.yml', url: url.href })
        : null
  }
}

async function lookup(url: URL, discover = false): Promise<{ policy?: Inspection; busy: boolean }> {
  const service = process.env.CRAWLER_INSPECTOR
  if (service)
    try {
      const response = await fetch(service + '/inspect', {
        method: 'POST',
        headers: discover ? { 'x-discover-feeds': '1' } : undefined,
        body: url.href,
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(27000)
      })
      return {
        busy: response.status === 429,
        policy: response.ok ? await response.json() : undefined
      }
    } catch {
      /* Keep catalog matches visible during a worker outage. */
    }
  return { busy: false }
}
