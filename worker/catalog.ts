import publications from '../data/catalog-settings/publications.json'
import { rules } from './rss/rules'
import { catalogRevisions } from './page-revisions'
import type { RankCatalog } from '../shared/runtime/catalog-order'
import type { Source } from '../shared/rss/posts'
import type { Entry } from '../shared/resources'

// Compile the editorial inventory only. Discovery and its history belong to the worker.
export type Site = Pick<
  Entry,
  'url' | 'name' | 'addedAt' | 'slug' | 'exercise' | 'description' | 'topic' | 'subtopic'
> & { category?: string }
export type CatalogSource = Source & { feedUrl?: string }
async function load(): Promise<Site[]> {
  if (Bun.env.WORKER_CATALOG) return Bun.file(Bun.env.WORKER_CATALOG).json()
  const { categories } = await import('../shared/editorial-catalog')
  const inventory = new Map<string, Site>()
  // Prefer editorial publications when a course or exercise shares a publisher URL.
  const ordered = categories.toSorted(
    (a, b) => Number(b.id === publications.category) - Number(a.id === publications.category)
  )
  for (const category of ordered) {
    for (const {
      url,
      name,
      topic,
      subtopic,
      addedAt,
      slug,
      exercise,
      description
    } of category.rows) {
      if (inventory.has(url)) continue
      inventory.set(url, {
        category: category.id,
        url,
        name,
        addedAt,
        slug,
        exercise,
        description,
        topic,
        subtopic
      })
    }
  }
  return [...inventory.values()]
}
let catalog: Promise<Site[]> | undefined
export function sites() {
  catalog ??= load()
  return catalog
}
export function selectSources(rows: Site[]): CatalogSource[] {
  return rows
    .filter(
      (row) =>
        !rules.catalogOnly.has(row.url) &&
        (!rules.sources.pinnedOnlyTopics.includes(row.topic) || rules.pins.has(row.url))
    )
    .map(({ url, name, topic, subtopic }) => ({
      url,
      name,
      topic,
      subtopic,
      feedUrl: rules.pins.get(url)?.feedUrl
    }))
}
export async function catalogSources() {
  return selectSources(await sites())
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
