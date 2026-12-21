import { policyNames } from './editorial/policies'
import { documents } from './docs/catalog'
import type { MetadataRoute } from 'next'
import { pageDates } from '../../shared/runtime/page-dates'
import { revisions } from '../../shared/page-revisions'
import { pages, all, summaries, searchTitles, detailMetadata } from './catalog'
import { origin, resourcePath, sponsorPath } from './shared'
export const dynamic = 'force-dynamic'
const hashes = revisions(all, pages, summaries, searchTitles, detailMetadata)
export default function sitemap(): MetadataRoute.Sitemap {
  const dates = pageDates(hashes)
  function item(path: string): MetadataRoute.Sitemap[number] {
    const lastModified = dates.get(path)
    return {
      url: origin + path,
      ...(lastModified ? { lastModified } : {})
    }
  }
  const collections = [...pages]
    .filter(([path, { collection: c, canonical }]) => path === canonical && c.rows.length)
    .map(([path]) => (path === '/' ? { ...item(path), url: origin + '/resources' } : item(path)))
  return [{ url: origin + '/' }].concat(
    collections,
    { url: origin + '/rss' },
    { url: origin + '/analytics' },
    item('/docs'),
    documents().map((doc) => item(doc.path)),
    { url: origin + '/about' },
    policyNames.map((key) => ({ url: origin + '/' + key })),
    { url: origin + '/agents' },
    { url: origin + '/api-reference' },
    { url: origin + sponsorPath },
    all.filter((row) => !row.canonicalSlug).map((row) => item(resourcePath(row)))
  )
}
