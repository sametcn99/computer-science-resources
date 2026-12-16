'use server'
import { inspectionUrl, type Inspection } from '../../../shared/inspection'
import { runtime } from '../../../shared/runtime/database'
import { all } from '../catalog'
import { repo, resourcePath, type Entry } from '../shared'

const index = new Map<string, Entry[]>()
for (const entry of all) {
  const host = new URL(entry.url).hostname
  const rows = index.get(host) ?? []
  rows.push(entry)
  index.set(host, rows)
}
function identity(url: URL) {
  return url.pathname.replace(/\/$/, '') + url.search
}
function link(row: Entry) {
  return { name: row.name, path: resourcePath(row) }
}
export async function inspect(input: string) {
  const url = inspectionUrl(input)
  if (!url)
    return {
      error: 'Enter a public HTTPS address without passwords, private tokens or custom ports.'
    }
  const rows = index.get(url.hostname) ?? []
  const direct = rows.find(
    (row) => identity(inspectionUrl(row.url) ?? new URL(row.url)) === identity(url)
  )
  const db = runtime()
  const source = db
    ?.query<{ url: string }, [string]>('SELECT url FROM sources WHERE feed=? LIMIT 1')
    .get(url.href)
  const entry = direct ?? (source && all.find((row) => row.url === source.url))
  const mapped =
    entry &&
    db
      ?.query<{ feed: string | null }, [string]>('SELECT feed FROM sources WHERE url=?')
      .get(entry.url)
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
    host: url.hostname,
    entry: entry ? link(entry) : null,
    feedMatch: !!entry && !direct,
    mapped: mapped ? !!mapped.feed : null,
    related: related.slice(0, 4).map(link),
    count: related.length,
    policy,
    busy,
    suggest:
      !entry && policy?.rss
        ? repo + '/issues/new?' + new URLSearchParams({ template: 'resource.yml', url: url.href })
        : null
  }
}
