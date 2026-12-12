import { readCatalog } from '../data/catalog'
import type { Entry } from './resources'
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
const aliases = new Map([
  ['https://techinterviewhandbook.org/', 'https://www.techinterviewhandbook.org/'],
  ['http://highscalability.com/', 'https://highscalability.com/']
])
export const feedUrls = new Map<string, string>()
export const summaries = new Map<string, string>()
for (const category of catalog)
  for (const topic of category.subcategories)
    for (const row of topic.resources) {
      if (!summaries.has(row.url)) summaries.set(row.url, row.summary)
      if (row.feedUrl) feedUrls.set(row.url, row.feedUrl)
      if (row.searchTitle) searchTitles.set(row.url, row.searchTitle)
    }
function canonicalSlug(url: string) {
  const target = aliases.get(url)
  if (target && summaries.has(target)) return slugFor(target)
}

export const categories = catalog.map((c) => {
  const topics = c.subcategories.map((t) => ({
    id: t.id,
    name: t.name,
    searchTitle: t.searchTitle,
    description: t.description,
    rows: unique(
      t.resources.map((r) => ({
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
  }))
  return {
    id: c.id,
    name: c.name,
    label: c.label ?? c.name,
    searchTitle: c.searchTitle,
    description: c.description,
    topics,
    // Interleave topics so the category's first pages represent the full subject.
    rows: unique(
      Array.from({ length: Math.max(...topics.map((t) => t.rows.length)) }, (_, i) =>
        topics.flatMap((t) => (t.rows[i] ? [t.rows[i]] : []))
      ).flat()
    )
  }
})

// Lead with a mix of subjects, then follow contributor order.
const first = [
  'LeetCode',
  'FreeCodeCamp',
  'Coursera',
  'HackerRank',
  'The Odin Project',
  'Exercism',
  'Codewars',
  'Khan Academy',
  'Frontend Mentor',
  'TryHackMe',
  'Codecademy',
  'GeeksforGeeks',
  'Codeforces',
  'Udemy',
  'Hack The Box',
  'edX',
  'CodinGame',
  'CodeChef'
]
const order = new Map(first.map((name, i) => [name, i]))
export const editorial = unique(categories.flatMap((c) => c.topics.flatMap((t) => t.rows))).sort(
  (a, b) => (order.get(a.name) ?? first.length) - (order.get(b.name) ?? first.length)
)

const forRanking = (rows: Entry[]) => rows.map(({ url, price }) => ({ url, price }))
const collections: RankCatalog['collections'] = [{ base: '/', rows: forRanking(editorial) }]
for (const category of categories) {
  const base = '/resources/' + category.id
  collections.push({ base, rows: forRanking(category.rows) })
  for (const topic of category.topics)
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
