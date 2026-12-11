import type { RankCatalog } from '../shared/runtime/catalog-order'
import { hackerNews } from './rss/hacker-news'
import type { Source } from '../shared/rss/posts'

// Compile the editorial inventory only. Discovery and its history belong to the worker.
type Site = { url: string; name: string; topic?: string }
async function load(): Promise<Site[]> {
  if (Bun.env.WORKER_CATALOG) return Bun.file(Bun.env.WORKER_CATALOG).json()
  const { categories } = await import('../shared/editorial-catalog')
  const inventory = new Map<string, Site>()
  for (const category of categories) {
    for (const { url, name, topic } of category.rows) {
      if (category.id === 'articles-research' && (topic !== 'Hacker News' || hackerNews.has(url)))
        inventory.set(url, { url, name, topic })
      else if (!inventory.has(url)) inventory.set(url, { url, name })
    }
  }
  return [...inventory.values()]
}
let catalog: Promise<Site[]> | undefined
export function sites() {
  catalog ??= load()
  return catalog
}
export async function catalogSources() {
  return (await sites()).filter((row): row is Source => !!row.topic)
}
export async function rankingCatalog(): Promise<RankCatalog> {
  if (Bun.env.WORKER_RANK_CATALOG) return Bun.file(Bun.env.WORKER_RANK_CATALOG).json()
  return (await import('../shared/editorial-catalog')).rankCatalog
}
if (import.meta.main) {
  await Bun.write('sites.input', JSON.stringify(await sites()))
  await Bun.write('ranking.input', JSON.stringify(await rankingCatalog()))
}
