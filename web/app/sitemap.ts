import { documents } from './docs/catalog'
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
    .map(([path]) => (path === '/' ? { ...item(path), url: origin + '/resources' } : item(path)))
  return [{ url: origin + '/' }].concat(
    collections,
    { url: origin + '/rss' },
    item('/docs'),
    documents().map((doc) => item(doc.path)),
    { url: origin + '/about' },
    { url: origin + '/agents' },
    { url: origin + '/api-reference' },
    { url: origin + sponsorPath },
    all.filter((row) => !row.canonicalSlug).map((row) => item(resourcePath(row)))
  )
}
