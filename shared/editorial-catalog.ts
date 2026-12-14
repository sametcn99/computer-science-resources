import priority from '../data/catalog-settings/editorial-priority.json'
import moves from '../data/resource-moves.json'
import { readCatalog, interleave } from '../data/catalog'
import type { Entry, ResourceMetadata } from './resources'
import type { RankCatalog } from './runtime/catalog-order'

// Keep the first listing for a URL within each independent collection.
export function unique(rows: Entry[]) {
  const seen = new Set<string>()
  return rows.filter((row) => {
    if (seen.has(row.url)) return false
    seen.add(row.url)
    return true
  })
}
// Derive permanent paths from the URL, independent of names, order and categories.
function slugFor(url: string) {
  const { hostname, pathname } = new URL(url)
  if (url === 'https://' + hostname + '/') return hostname
  const stem = pathname
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 54)
    .replace(/^-|-$/g, '')
  const digest = Bun.SHA256.hash(url, 'hex').slice(0, 10)
  return [hostname, stem, digest].filter(Boolean).join('-')
}
// Keep long descriptions on the server, out of the card and search payloads.
const catalog = await readCatalog()
export const searchTitles = new Map<string, string>()
// Only group verified redirects. Distinct paths on the same host can teach different subjects.
const aliases = new Map(moves.map((move) => [move.previous, move.current]))
// Only store non-default detail metadata. Keep it out of search results and card payloads.
export const detailMetadata = new Map<string, ResourceMetadata>()
export const summaries = new Map<string, string>()
for (const category of catalog)
  for (const topic of category.subcategories)
    for (const row of topic.resources) {
      const { addedBy, addedByName, issueNumber, productRelated, productRelatedFeed } = row
      if (issueNumber || productRelated !== undefined || productRelatedFeed !== undefined) {
        detailMetadata.set(row.url, {
          addedBy,
          addedByName,
          issueNumber,
          productRelated,
          productRelatedFeed
        })
      }
      if (!summaries.has(row.url)) summaries.set(row.url, row.summary)
      if (row.searchTitle) searchTitles.set(row.url, row.searchTitle)
    }
function canonicalSlug(url: string) {
  const target = aliases.get(url)
  if (target && summaries.has(target)) return slugFor(target)
}

export const categories = catalog.map((c) => {
  const topics = c.subcategories.map((t) => {
    const byUrl = new Map(
      t.subtopics?.flatMap((child) => child.resources.map((r) => [r.url, child.name] as const))
    )
    const rows = unique(
      t.resources.map((r) => ({
        ...(byUrl.has(r.url) ? { subtopic: byUrl.get(r.url) } : {}),
        ...(r.accessCheck ? { accessCheck: r.accessCheck } : {}),
        ...(r.exercise ? { exercise: r.exercise } : {}),
        name: r.name,
        addedAt: r.addedAt,
        url: r.url,
        description: r.description,
        price: r.price,
        slug: slugFor(r.url),
        canonicalSlug: canonicalSlug(r.url),
        category: c.id,
        topic: t.name
      }))
    )
    const entries = new Map(rows.map((row) => [row.url, row]))
    const subtopics = t.subtopics?.map((child) => ({
      id: child.id,
      name: child.name,
      description: child.description,
      searchTitle: child.searchTitle,
      rows: child.resources.map((r) => entries.get(r.url)!)
    }))
    return {
      id: t.id,
      name: t.name,
      description: t.description,
      searchTitle: t.searchTitle,
      rows,
      subtopics
    }
  })
  return {
    id: c.id,
    name: c.name,
    label: c.label ?? c.name,
    searchTitle: c.searchTitle,
    description: c.description,
    topics,
    // Interleave topics so the category's first pages represent the full subject.
    rows: unique(interleave(topics.map((t) => t.rows)))
  }
})

// Lead with a mix of subjects, then follow contributor order.
const order = new Map(priority.map((url, i) => [url, i]))
export const editorial = unique(categories.flatMap((c) => c.topics.flatMap((t) => t.rows))).sort(
  (a, b) => (order.get(a.url) ?? priority.length) - (order.get(b.url) ?? priority.length)
)

const forRanking = (rows: Entry[]) => rows.map(({ url, price }) => ({ url, price }))
const collections: RankCatalog['collections'] = [{ base: '/', rows: forRanking(editorial) }]
for (const category of categories) {
  const base = '/resources/' + category.id
  collections.push({ base, rows: forRanking(category.rows) })
  for (const parent of category.topics)
    for (const topic of [
      parent,
      ...(parent.subtopics ?? []).map((t) => ({ ...t, id: parent.id + '/' + t.id }))
    ])
      collections.push({
        base: base + '/' + topic.id,
        rows: forRanking(topic.rows),
        priceRoutes: true
      })
}
export const rankCatalog: RankCatalog = {
  id: Bun.SHA256.hash(JSON.stringify(collections), 'hex'),
  collections
}
