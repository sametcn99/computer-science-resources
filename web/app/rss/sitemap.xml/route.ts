import { runtime, schemaVersion } from '../../../../shared/runtime/database'
import { origin } from '../../shared'

const limit = 10000
export function GET(request: Request) {
  const db = runtime()
  const headers = { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-store' }
  if (!db || schemaVersion(db) < 12) return new Response(null, { status: 503, headers })
  const page = new URL(request.url).searchParams.get('page')
  if (page !== null && !/^[1-9]\d{0,4}$/.test(page))
    return new Response(null, { status: 404, headers })
  const now = Date.now()
  return db.transaction(() => {
    const count = db
      .query<{ n: number }, [number]>('SELECT count(*) n FROM rss_search_visible WHERE expires>?')
      .get(now)!.n
    const parts = Math.ceil(count / limit)
    const index = !page && parts > 1
    if (page && Number(page) > parts) return new Response(null, { status: 404, headers })
    const root = index ? 'sitemapindex' : 'urlset'
    const rows = index
      ? Array.from(
          { length: parts },
          (_, i) =>
            '<sitemap><loc>' + origin + '/rss/sitemap.xml?page=' + (i + 1) + '</loc></sitemap>'
        )
      : db
          .query<{ id: string }, [number, number, number]>(
            'SELECT id FROM rss_search_visible WHERE expires>? ORDER BY sequence LIMIT ? OFFSET ?'
          )
          .all(now, limit, (Number(page ?? 1) - 1) * limit)
          .map(({ id }) => '<url><loc>' + origin + '/rss/post/' + id + '</loc></url>')
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?>\n<' +
        root +
        ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        rows.join('\n') +
        '\n</' +
        root +
        '>',
      { headers }
    )
  })()
}
