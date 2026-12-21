import { actions, depths, times, placements, validId } from './schema'
import { dimensions, type Point } from './store'
import { all, pages, sections } from '../catalog'
import { resourcePath } from '../shared'

export const byPath = new Map(all.map((r) => [resourcePath(r), r]))
export const categoryNames = new Map(sections.map((s) => [s.id, s.name]))
const fixed = new Set([
  '/',
  '/profile',
  '/analytics',
  '/resources',
  '/rss',
  '/docs',
  '/bot',
  '/about',
  '/api-reference',
  '/agents',
  '/privacy',
  '/publishers',
  '/sponsor',
  '/stats',
  '/terms',
  '/accessibility',
  '/contact',
  '/changelog',
  '/faq',
  '/copyright',
  '/security',
  '/computer-history',
  '/other'
])
export function parse(data: unknown, h: Headers): { id: string; points: Point[] } | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return
  const input = data as Record<string, string>
  if (
    Object.values(input).some((x) => typeof x !== 'string' || x.length > 256) ||
    input.v !== '1' ||
    !validId(input.eventId)
  )
    return
  const { event, eventId: id, path, source, campaign, mode, placement } = input
  const points: Point[] = []
  let fields: string[] = []
  if (event === 'page_view') {
    fields = ['path', 'source', 'campaign', 'mode']
    const item = byPath.get(path)
    const collection = pages.get(path)?.collection
    if (!item && !collection && !fixed.has(path)) return
    points.push(
      ['views', item ? 'Resource details' : (collection?.base ?? path)],
      ...dimensions(h, source, campaign, mode)
    )
    if (item) points.push(['resources', path])
    const category = item?.category ?? collection?.category
    if (category) points.push(['categories', category])
  } else if (event === 'engagement') {
    fields = ['duration', 'depth']
    if (!times.includes(input.duration) || !depths.includes(input.depth)) return
    points.push(['duration', input.duration], ['depth', input.depth])
  } else if (actions.some((x) => x === event)) {
    if (event === 'resource_open' || event === 'source_visit') {
      fields = ['path', 'placement']
      if (!byPath.has(path) || !placements.includes(placement)) return
      points.push(
        [event === 'source_visit' ? 'outbound' : 'opened', path],
        ['placements', placement]
      )
      if (event === 'source_visit') points.push(['clicks', 'Catalog'])
    }
    points.push(['events', event])
  } else return
  if (Object.keys(input).some((k) => !['v', 'eventId', 'event', ...fields].includes(k))) return
  return { id, points }
}
