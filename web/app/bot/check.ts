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
  let policy: Inspection | undefined
  let busy = false
  try {
    const service = process.env.CRAWLER_INSPECTOR
    if (service) {
      const response = await fetch(service + '/inspect', {
        method: 'POST',
        body: url.href,
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(22000)
      })
      busy = response.status === 429
      if (response.ok) policy = await response.json()
    }
  } catch {
    /* Catalog results remain useful if the worker is offline. */
  }
  return {
    url: url.href,
    host: site(url),
    siteMatch,
    entry: entry ? link(entry) : null,
    feedMatch: !!feed && !direct,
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
