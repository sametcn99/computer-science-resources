import { catalogRevisions } from './page-revisions'
import type { RankCatalog } from '../shared/runtime/catalog-order'
import { hackerNews } from './rss/hacker-news'
import type { Source } from '../shared/rss/posts'
import type { Entry } from '../shared/resources'

// Compile the editorial inventory only. Discovery and its history belong to the worker.
export type Site = Pick<
  Entry,
  'url' | 'name' | 'addedAt' | 'slug' | 'exercise' | 'description' | 'topic'
> & {
  feedUrl?: string
}
export type CatalogSource = Source & { feedUrl?: string }
async function load(): Promise<Site[]> {
  if (Bun.env.WORKER_CATALOG) return Bun.file(Bun.env.WORKER_CATALOG).json()
  const { categories, feedUrls } = await import('../shared/editorial-catalog')
  const inventory = new Map<string, Site>()
  // Prefer editorial publications when a course or exercise shares a publisher URL.
  const ordered = categories.toSorted(
    (a, b) => Number(b.id === 'articles-research') - Number(a.id === 'articles-research')
  )
  for (const category of ordered) {
    for (const { url, name, topic, addedAt, slug, exercise, description } of category.rows) {
      if (inventory.has(url)) continue
      const feedUrl = feedUrls.get(url) ?? hackerNews.get(url)
      inventory.set(url, { url, name, addedAt, slug, exercise, description, topic, feedUrl })
    }
  }
  return [...inventory.values()]
}
let catalog: Promise<Site[]> | undefined
export function sites() {
  catalog ??= load()
  return catalog
}
// Keep these resources searchable without discovering or polling their feeds.
const catalogOnly = new Set([
  'https://en.wikibooks.org/wiki/Bash_Shell_Scripting',
  'https://crackmes.one/'
])
export async function catalogSources() {
  return (await sites()).filter(
    // HN comment and archive pages advertise the unrelated front page feed.
    (row) => (row.topic !== 'Hacker News' || !!row.feedUrl) && !catalogOnly.has(row.url)
  )
}
export async function rankingCatalog(): Promise<RankCatalog> {
  if (Bun.env.WORKER_RANK_CATALOG) return Bun.file(Bun.env.WORKER_RANK_CATALOG).json()
  return (await import('../shared/editorial-catalog')).rankCatalog
}
if (import.meta.main) {
  const hashes = await catalogRevisions()
  const dates = Bun.argv.includes('--legacy-dates')
    ? await (await import('./legacy-dates')).buildDates(hashes)
    : new Map()
  await Bun.write('revisions.input', JSON.stringify({ hashes: [...hashes], dates: [...dates] }))
  await Bun.write('sites.input', JSON.stringify(await sites()))
  await Bun.write('ranking.input', JSON.stringify(await rankingCatalog()))
}
