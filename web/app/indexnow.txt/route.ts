import { indexNowKey } from '../../../shared/rss/search-pages'

export const dynamic = 'force-dynamic'
export function GET() {
  const key = indexNowKey()
  return new Response(key ?? null, {
    status: key ? 200 : 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      'Cache-Control': 'no-store'
    }
  })
}
