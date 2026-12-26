import { deadline } from '../shared/rss/links'

export async function rssSample(
  origin: string,
  read: (url: string) => Promise<string>,
  now = Date.now()
) {
  const root = origin + '/rss/sitemap.xml'
  const locations = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  const xml = await read(root)
  let pages = locations(xml)
  if (xml.includes('<sitemapindex')) {
    const parts = pages
    pages = []
    for (const i of new Set([0, Math.floor(parts.length / 2), parts.length - 1])) {
      const expected = root + '?page=' + (i + 1)
      if (parts[i] !== expected) throw Error('Unexpected RSS sitemap part')
      pages.push(...locations(await read(expected)))
    }
  }
  const paths = pages.flatMap((url) => {
    const prefix = origin + '/rss/post/'
    return url.startsWith(prefix) && deadline(url.slice(prefix.length)) > now
      ? [url.slice(origin.length)]
      : []
  })
  return Array.from({ length: Math.min(paths.length, 10) }, (_, i) => ({
    group: 'rss',
    path: paths[Math.round((i * (paths.length - 1)) / Math.max(1, Math.min(paths.length, 10) - 1))]
  }))
}

type Row = { keys: string[]; clicks: number; impressions: number; position: number }
export async function rssPerformance(
  query: (body: unknown) => Promise<{ rows?: Row[] }>,
  startDate: string,
  endDate: string
) {
  const payload = {
    startDate,
    endDate,
    type: 'web',
    dataState: 'final',
    aggregationType: 'byPage',
    dimensionFilterGroups: [
      {
        filters: [
          {
            dimension: 'page',
            operator: 'includingRegex',
            expression: '^https://csbuddy\\.dev/rss/post/[a-z0-9]+-[a-f0-9]{32}$'
          }
        ]
      }
    ]
  }
  // Group by date without query dimensions so anonymized searches are not dropped.
  const days = (await query({ ...payload, dimensions: ['date'] })).rows ?? []
  const clicks = days.reduce((sum, row) => sum + row.clicks, 0)
  const impressions = days.reduce((sum, row) => sum + row.impressions, 0)
  const weighted = days.reduce((sum, row) => sum + row.position * row.impressions, 0)
  const topPages = (await query({ ...payload, dimensions: ['page'], rowLimit: 100 })).rows ?? []
  return {
    startDate,
    endDate,
    clicks,
    impressions,
    ctr: impressions ? clicks / impressions : null,
    position: impressions ? weighted / impressions : null,
    days,
    topPages
  }
}
