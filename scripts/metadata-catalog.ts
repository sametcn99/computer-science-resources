import { readCatalog } from '../data/catalog'

type Site = { url: string; name: string }
export async function sites(): Promise<Site[]> {
  if (Bun.env.METADATA_CATALOG) return Bun.file(Bun.env.METADATA_CATALOG).json()
  const catalog = await readCatalog()
  const unique = new Map<string, Site>()
  for (const category of catalog)
    for (const topic of category.subcategories)
      for (const { url, name } of topic.resources) unique.set(url, { url, name })
  return [...unique.values()]
}
if (import.meta.main) await Bun.write('sites.input', JSON.stringify(await sites()))
