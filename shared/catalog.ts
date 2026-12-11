import snapshot from '../data/tranco.json'
import { readCatalog } from '../data/catalog'
import { popularPicks, popularPicksByPrice } from './popular'
import { pagePath, pageSize, prices, type Entry, type Price, type Section } from './resources'

// Keep the first listing for a URL within each independent collection.
function unique(rows: Entry[]) {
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
export const summaries = new Map<string, string>()
for (const category of catalog)
  for (const topic of category.subcategories)
    for (const row of topic.resources) {
      if (!summaries.has(row.url)) summaries.set(row.url, row.summary)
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
        name: r.name,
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
function topicLinks(c: (typeof categories)[number]) {
  return c.topics.map((t) => ({ id: t.id, name: t.name, count: t.rows.length }))
}
export const sections = categories.map((c) => ({
  id: c.id,
  name: c.label,
  count: c.rows.length,
  topics: topicLinks(c)
}))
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
const editorial = unique(categories.flatMap((c) => c.topics.flatMap((t) => t.rows))).sort(
  (a, b) => (order.get(a.name) ?? first.length) - (order.get(b.name) ?? first.length)
)
// One order per published snapshot keeps static pages and virtual windows in agreement.
const ranks = new Map(Object.entries(snapshot.ranks))
const positions = new Map(
  editorial.map(({ url }) => {
    const rank = ranks.get(new URL(url).hostname.replace(/^www\./, ''))
    const shuffle = rank === undefined ? Bun.SHA256.hash(snapshot.id + '\n' + url, 'hex') : ''
    return [url, { rank: rank ?? Infinity, shuffle }] as const
  })
)
function byTranco(a: Entry, b: Entry) {
  const left = positions.get(a.url)!
  const right = positions.get(b.url)!
  return left.rank - right.rank || left.shuffle.localeCompare(right.shuffle, 'en')
}
export const all = editorial.toSorted(byTranco)
export type Collection = {
  base: string
  searchTitle?: string
  title: string
  description: string
  rows: Entry[]
  category?: string
  topics?: Section[]
  topic?: string
  price?: Price
  saved?: boolean
  picks?: Entry[]
  picksByPrice?: Record<Price, Entry[]>
}
export const pages = new Map<string, { collection: Collection; page: number; canonical: string }>()
function add(collection: Collection) {
  if (!collection.saved) {
    const global = collection.base === '/'
    collection.picks = popularPicks(collection.rows, {}, global)
    if (!collection.topic)
      collection.picksByPrice = popularPicksByPrice(collection.rows, {}, global)
  }
  collection.rows = collection.rows.toSorted(byTranco)
  const count = collection.saved ? 1 : Math.max(1, Math.ceil(collection.rows.length / pageSize))
  // A category with one topic exposes the same list at both legacy paths.
  const canonicalBase =
    collection.topic && !collection.price && collection.topics?.length === 1
      ? '/resources/' + collection.category
      : collection.base
  for (let page = 1; page <= count; page++)
    pages.set(pagePath(collection.base, page), {
      collection,
      page,
      canonical: pagePath(canonicalBase, page)
    })
}
add({
  base: '/',
  title: 'All resources',
  description: `Explore ${all.length} computer science resources, including coding exercises, courses, labs, interview prep, technical articles and research papers.`,
  rows: editorial
})
add({
  base: '/saved',
  title: 'Saved resources',
  description: 'Resources bookmarked on this device.',
  rows: all,
  saved: true
})
for (const c of categories) {
  const base = '/resources/' + c.id
  const common = {
    category: c.id,
    topics: topicLinks(c)
  }
  add({
    ...common,
    base,
    title: c.name,
    searchTitle: c.searchTitle,
    description: c.description,
    rows: c.rows
  })
  for (const t of c.topics) {
    const topicBase = base + '/' + t.id
    const info = { ...common, topic: t.id, searchTitle: t.searchTitle }
    add({
      ...info,
      base: topicBase,
      title: t.name,
      description:
        t.description ?? `Browse ${t.rows.length} resources for ${t.name}. ${c.description}`,
      rows: t.rows
    })
    for (const price of prices) {
      const rows = t.rows.filter((r) => r.price === price)
      add({
        ...info,
        base: topicBase + '/' + price,
        price,
        title: t.name,
        description:
          t.description ??
          `Explore ${rows.length} ${price} resources for ${t.name}. ${c.description}`,
        rows
      })
    }
  }
}
