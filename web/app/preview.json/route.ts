import { runtime } from '../../../shared/runtime/database'
import { resources } from '../recommendations'
export function GET(request: Request) {
  const resource = resources.get(new URL(request.url).searchParams.get('slug') ?? '')
  if (!resource) return new Response(null, { status: 404 })
  const row = runtime()
    ?.query<{ preview: string | null }, [string]>('SELECT preview FROM previews WHERE url=?')
    .get(resource.row.url)
  return Response.json(row?.preview ? JSON.parse(row.preview) : null, {
    headers: { 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex' }
  })
}
