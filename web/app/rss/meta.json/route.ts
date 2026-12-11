import { current } from '../../../../shared/rss/publication'

export async function GET() {
  const { count, updated, version } = await current()
  return Response.json(
    { count, updated, version },
    { headers: { 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex' } }
  )
}
