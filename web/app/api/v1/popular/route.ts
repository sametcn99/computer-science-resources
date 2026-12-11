import { popularPicks } from '../../../../../shared/popular'
import { pages } from '../../../catalog'
import { liveRanks } from '../../../live-metadata'

export function GET(request: Request) {
  const path = new URL(request.url).searchParams.get('collection') ?? '/'
  const scope = pages.get(path)?.collection
  if (!scope || scope.saved || scope.base !== path)
    return Response.json({ error: 'Unknown public collection.' }, { status: 404 })
  const ranks = liveRanks()
  return Response.json({
    collection: path,
    resources: ranks ? popularPicks(scope.rows, ranks, path === '/') : (scope.picks ?? [])
  })
}
