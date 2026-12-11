import { studyGuide } from './study-guides'
import { categories, editorial, rankCatalog } from './editorial-catalog'
export { categories, searchTitles, summaries } from './editorial-catalog'
import { popularPicks, popularPicksByPrice } from './popular'
import { pagePath, pageSize, prices, type Entry, type Price, type Section } from './resources'

function topicLinks(c: (typeof categories)[number]) {
  return c.topics.map((t) => ({ id: t.id, name: t.name, count: t.rows.length }))
}
export const sections = categories.map((c) => ({
  id: c.id,
  name: c.label,
  count: c.rows.length,
  topics: topicLinks(c)
}))
// Editorial order is the complete offline catalog and HTML fallback.
export const all = editorial
export const catalogOrderId = rankCatalog.id
export type Collection = {
  base: string
  searchTitle?: string
  title: string
  description: string
  rows: Entry[]
  category?: string
  topics?: Section[]
  topic?: string
  guide?: ReturnType<typeof studyGuide>
  availablePrices?: Price[]
  price?: Price
  picks?: Entry[]
  picksByPrice?: Record<Price, Entry[]>
}
export const pages = new Map<string, { collection: Collection; page: number; canonical: string }>()
function add(collection: Collection, equivalent?: string) {
  collection.guide = studyGuide(collection.base, collection.rows)
  const global = collection.base === '/'
  collection.picks = popularPicks(collection.rows, {}, global)
  if (!collection.topic) collection.picksByPrice = popularPicksByPrice(collection.rows, {}, global)
  const count = Math.max(1, Math.ceil(collection.rows.length / pageSize))
  // A category with one topic exposes the same list at both legacy paths.
  const canonicalBase =
    collection.topic && !collection.price && collection.topics?.length === 1
      ? '/resources/' + collection.category
      : collection.base
  for (let page = 1; page <= count; page++)
    pages.set(pagePath(collection.base, page), {
      collection,
      page,
      canonical: pagePath(equivalent ?? canonicalBase, page)
    })
}
add({
  base: '/',
  title: 'All resources',
  description: `Explore ${all.length} computer science resources, including coding exercises, courses, labs, interview prep, technical articles and research papers.`,
  rows: editorial
})
for (const c of categories) {
  const base = '/resources/' + c.id
  const available = (rows: Entry[]) =>
    prices.filter((price) => rows.some((row) => row.price === price))
  const common = {
    category: c.id,
    topics: topicLinks(c)
  }
  add({
    ...common,
    base,
    availablePrices: c.topics.length === 1 ? available(c.rows) : undefined,
    title: c.name,
    searchTitle: c.searchTitle,
    description: c.description,
    rows: c.rows
  })
  for (const t of c.topics) {
    const topicBase = base + '/' + t.id
    const info = {
      ...common,
      topic: t.id,
      availablePrices: available(t.rows),
      searchTitle: t.searchTitle
    }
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
      add(
        {
          ...info,
          base: topicBase + '/' + price,
          price,
          title: t.name,
          description:
            t.description ??
            `Explore ${rows.length} ${price} resources for ${t.name}. ${c.description}`,
          rows
        },
        rows.length === t.rows.length ? pages.get(topicBase)!.canonical : undefined
      )
    }
  }
}
