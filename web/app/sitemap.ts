import type { MetadataRoute } from 'next'
import updates from '../../data/page-updates.json'
import { revisions } from '../../shared/page-revisions'
import { pages, all, summaries, searchTitles } from './catalog'
import { origin, resourcePath, sponsorPath } from './shared'
export default function sitemap(): MetadataRoute.Sitemap {
  const hashes = revisions(all, pages, summaries, searchTitles)
  function item(path: string): MetadataRoute.Sitemap[number] {
    const record = (updates as Record<string, { date: string; hash: string }>)[path]
    return {
      url: origin + path,
      ...(record && hashes.get(path) === record.hash ? { lastModified: record.date } : {})
    }
  }
  const collections = [...pages]
    .filter(([path, { collection: c, canonical }]) => path === canonical && c.rows.length)
    .map(([path]) => item(path))
  return collections.concat(
    { url: origin + '/rss' },
    { url: origin + '/about' },
    { url: origin + '/agents' },
    { url: origin + '/api-reference' },
    { url: origin + sponsorPath },
    all.filter((row) => !row.canonicalSlug).map((row) => item(resourcePath(row)))
  )
}
