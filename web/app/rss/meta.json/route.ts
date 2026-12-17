import { current } from '../../../../shared/rss/publication'
import { resourceFeeds } from '../resource-feeds'
import { resourcePublishers } from '../resource-posts'

export function GET(request: Request) {
  const { count, updated, version } = current()
  const resources =
    new URL(request.url).searchParams.get('resources') === '1'
      ? resourcePublishers(version)
      : undefined
  const followable = resources ? [...resourceFeeds(undefined, 'followable').keys()] : undefined
  return Response.json(
    { count, updated, version, resources, followable },
    { headers: { 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex' } }
  )
}
