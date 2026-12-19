import { slotWindow, sourceSlots } from './source-runs'
import { studyGuide } from './study-guides'
import { categories, editorial, rankCatalog } from './editorial-catalog'
export { categories, detailMetadata, searchTitles, summaries } from './editorial-catalog'
import { popularPicks, popularPicksByPrice } from './popular'
import {
  pagePath,
  pageSize,
  prices,
  type Entry,
  type Price,
  type Section,
  type TopicSection
} from './resources'

function topicLinks(c: (typeof categories)[number]) {
  return c.topics.map((t) => ({
    id: t.id,
    name: t.name,
    count: t.rows.length,
    ...(t.subtopics
      ? { subtopics: t.subtopics.map((s) => ({ id: s.id, name: s.name, count: s.rows.length })) }
      : {})
  }))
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
  topics?: TopicSection[]
  parent?: Section
  topic?: string
  pricePaths?: Record<string, string>
  priceCounts?: Partial<Record<Price, number>>
  guide?: ReturnType<typeof studyGuide>
  availablePrices?: Price[]
  price?: Price
  picks?: Entry[]
  picksByPrice?: Record<Price, Entry[]>
}
export type CatalogPage = {
  collection: Collection
  page: number
  canonical: string
  window: ReturnType<typeof slotWindow>
}
export const pages = new Map<string, CatalogPage>()
export const legacyPages = new Map<string, string>()
function add(collection: Collection, equivalent?: string) {
  collection.guide = studyGuide(collection.base, collection.rows)
  const global = collection.base === '/'
  collection.picks = popularPicks(collection.rows, {}, global)
  if (!collection.topic) collection.picksByPrice = popularPicksByPrice(collection.rows, {}, global)
  const total = collection.rows.length
  const starts = sourceSlots(
    collection.rows.map((r) => r.url),
    pageSize
  )
  const count = starts.offsets.length
  // A category with one topic exposes the same list at both legacy paths.
  const canonicalBase =
    collection.topic && !collection.parent && !collection.price && collection.topics?.length === 1
      ? '/resources/' + collection.category
      : collection.base
  for (let page = 1; page <= count; page++)
    pages.set(pagePath(collection.base, page), {
      collection,
      page,
      window: slotWindow(starts, total, page),
      canonical: pagePath(equivalent ?? canonicalBase, page)
    })
  // Keep old flat bookmarks beyond the grouped range pointed at their first resource.
  let target = 1
  for (let page = count + 1; page <= Math.ceil(total / pageSize); page++) {
    while (target < count && starts.starts[starts.offsets[target]] <= (page - 1) * pageSize)
      target++
    const base = equivalent ?? canonicalBase
    legacyPages.set(
      pagePath(collection.base, page),
      pagePath(base === '/' ? '/resources' : base, target)
    )
  }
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
  for (const group of c.topics)
    for (const t of [group, ...(group.subtopics ?? [])]) {
      const child = t !== group
      const topic = child ? group.id + '/' + t.id : t.id
      const topicBase = base + '/' + topic
      const info = {
        ...common,
        topic,
        parent: child ? { id: group.id, name: group.name, count: group.rows.length } : undefined,
        availablePrices: available(t.rows),
        pricePaths: {} as Record<string, string>,
        priceCounts: {} as Partial<Record<Price, number>>,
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
        if (rows.length) info.priceCounts[price] = rows.length
        const parentPrice = child ? pages.get(base + '/' + group.id + '/' + price) : undefined
        // Only consolidate entire ordered series. Re-evaluate when the catalog changes.
        const sameSeries =
          parentPrice &&
          rows.length > 0 &&
          rows.length === parentPrice.collection.rows.length &&
          rows.every((row, i) => row.url === parentPrice.collection.rows[i].url)
        const equivalent =
          rows.length === t.rows.length
            ? pages.get(topicBase)!.canonical
            : sameSeries
              ? parentPrice.canonical
              : undefined
        info.pricePaths[price] = equivalent ?? topicBase + '/' + price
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
          equivalent
        )
      }
    }
}
