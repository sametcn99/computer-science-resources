import type { Collection } from './catalog'
import type { Entry } from './resources'
import { pageSize } from './resources'
import tasks from '../data/practice-tasks.json'

export function fingerprint(data: unknown) {
  return Bun.SHA256.hash(JSON.stringify(data), 'hex').slice(0, 24)
}
export function detailRevision(row: Entry, summary?: string, title?: string) {
  return fingerprint([
    row.name,
    row.topic,
    row.url,
    row.price,
    row.description,
    row.accessCheck,
    summary,
    title,
    (tasks as Record<string, string>)[row.url]
  ])
}
export function revisions(
  all: Entry[],
  pages: Map<string, { collection: Collection; page: number; canonical: string }>,
  summaries: Map<string, string>,
  titles: Map<string, string>
) {
  const hashes = new Map<string, string>()
  for (const row of all) {
    if (row.canonicalSlug) continue
    hashes.set(
      '/resource/' + row.slug,
      detailRevision(row, summaries.get(row.url), titles.get(row.url))
    )
  }
  for (const [path, { collection: c, page, canonical }] of pages) {
    if (canonical !== path || !c.rows.length) continue
    const rows = c.rows.slice((page - 1) * pageSize, page * pageSize)
    hashes.set(
      path,
      fingerprint([
        c.title,
        c.searchTitle,
        page === 1 ? [c.description, c.guide] : null,
        rows.map((r) => [r.url, r.name, r.price, r.description, r.accessCheck])
      ])
    )
  }
  return hashes
}
