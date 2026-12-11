import { conditional } from '../api/v1/conditional'
import { previewFor } from '../live-metadata'
import { resources } from '../recommendations'

export function GET(request: Request) {
  const resource = resources.get(new URL(request.url).searchParams.get('slug') ?? '')
  if (!resource) return new Response(null, { status: 404 })
  const preview = previewFor(resource.row.url)
  return conditional(
    request,
    Response.json(preview, { headers: { 'X-Robots-Tag': 'noindex' } }),
    preview
      ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600'
      : 'public, max-age=300'
  )
}
