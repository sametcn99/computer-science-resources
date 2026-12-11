import type { MetadataRoute } from 'next'
import { pages, all } from './catalog'
import { origin, resourcePath, sponsorPath } from './shared'
export default function sitemap(): MetadataRoute.Sitemap {
  const collections = [...pages]
    .filter(
      ([path, { collection: c, canonical }]) => path === canonical && !c.saved && c.rows.length
    )
    .map(([path]) => ({ url: origin + path }))
  return collections.concat(
    { url: origin + '/rss' },
    { url: origin + '/about' },
    { url: origin + '/agents' },
    { url: origin + '/api-reference' },
    { url: origin + sponsorPath },
    all.filter((row) => !row.canonicalSlug).map((row) => ({ url: origin + resourcePath(row) }))
  )
}
