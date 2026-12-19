import { startingArticles } from './reading'
import type { CatalogPage } from './catalog'
import type { Entry, ResourceMetadata } from './resources'

export function fingerprint(data: unknown) {
  return Bun.SHA256.hash(JSON.stringify(data), 'hex').slice(0, 24)
}
export function detailRevision(
  row: Entry,
  summary?: string,
  title?: string,
  metadata?: ResourceMetadata
) {
  return fingerprint([
    row.name,
    row.topic,
    row.url,
    row.price,
    row.description,
    row.accessCheck,
    summary,
    title,
    row.exercise,
    ...(metadata?.issueNumber
      ? [metadata.addedBy, metadata.addedByName, metadata.issueNumber]
      : []),
    ...(metadata?.productRelated ? ['productRelated'] : []),
    ...(metadata?.productRelatedFeed ? ['productRelatedFeed'] : []),
    ...startingArticles(row.url),
    ...(row.subtopic ? [row.subtopic] : [])
  ])
}
export function revisions(
  all: Entry[],
  pages: Map<string, CatalogPage>,
  summaries: Map<string, string>,
  titles: Map<string, string>,
  detailMetadata: Map<string, ResourceMetadata>
) {
  const hashes = new Map<string, string>()
  for (const row of all) {
    if (row.canonicalSlug) continue
    hashes.set(
      '/resource/' + row.slug,
      detailRevision(row, summaries.get(row.url), titles.get(row.url), detailMetadata.get(row.url))
    )
  }
  for (const [path, { collection: c, page, canonical, window }] of pages) {
    if (canonical !== path || !c.rows.length) continue
    const rows = c.rows.slice(window.start, window.end)
    hashes.set(
      path,
      fingerprint([
        c.title,
        c.searchTitle,
        page === 1 ? [c.description, c.guide] : null,
        ...(page === 1 && c.price && (c.availablePrices?.length ?? 0) > 1
          ? [c.priceCounts, c.pricePaths]
          : []),
        rows.map((r) => [r.url, r.name, r.price, r.description, r.accessCheck])
      ])
    )
  }
  return hashes
}
