import { liveMetadata } from '../live-metadata'
import { resources } from '../recommendations'
import { previews } from '../catalog'
export function GET(request: Request) {
  const resource = resources.get(new URL(request.url).searchParams.get('slug') ?? '')
  if (!resource) return new Response(null, { status: 404 })
  const pages = liveMetadata()?.pages ?? previews
  return Response.json(pages[resource.row.url] ?? null, {
    headers: { 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex' }
  })
}
