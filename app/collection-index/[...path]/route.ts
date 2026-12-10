import { pages } from '../../catalog'

export const dynamicParams = false
export const dynamic = 'force-static'
export function generateStaticParams() {
  return [...pages.values()]
    .filter(({ page, collection }) => page === 1 && collection.base !== '/' && !collection.saved)
    .map(({ collection }) => ({ path: collection.base.slice(1).split('/') }))
}

export async function GET(
  _request: Request,
  { params }: RouteContext<'/collection-index/[...path]'>
) {
  const base = '/' + (await params).path.join('/')
  const collection = pages.get(base)?.collection
  if (!collection || collection.base !== base || collection.saved)
    return new Response(null, { status: 404 })
  return Response.json(collection.rows, { headers: { 'X-Robots-Tag': 'noindex' } })
}
