import type { RankCatalog } from '../shared/runtime/catalog-order'
import { hackerNews } from './rss/hacker-news'
import type { Source } from '../shared/rss/posts'

// Compile the editorial inventory only. Discovery and its history belong to the worker.
type Site = { url: string; name: string; topic?: string; feedUrl?: string }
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
    for (const { url, name, topic } of category.rows) {
      if (inventory.has(url)) continue
      const feedUrl = feedUrls.get(url) ?? hackerNews.get(url)
      // HN comment and archive pages advertise the unrelated front page feed.
      if (topic === 'Hacker News' && !feedUrl) inventory.set(url, { url, name })
      else inventory.set(url, { url, name, topic, feedUrl })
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
    (row): row is CatalogSource => !!row.topic && !catalogOnly.has(row.url)
  )
}
export async function rankingCatalog(): Promise<RankCatalog> {
  if (Bun.env.WORKER_RANK_CATALOG) return Bun.file(Bun.env.WORKER_RANK_CATALOG).json()
  return (await import('../shared/editorial-catalog')).rankCatalog
}
if (import.meta.main) {
  await Bun.write('sites.input', JSON.stringify(await sites()))
  await Bun.write('ranking.input', JSON.stringify(await rankingCatalog()))
}
