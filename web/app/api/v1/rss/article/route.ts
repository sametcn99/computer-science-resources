import { redistribute } from '../../../../../../shared/rss/rights'
import { current } from '../../../../../../shared/rss/publication'
import { runtime } from '../../../../../../shared/runtime/database'
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const url = params.get('url') ?? ''
  if (
    url.length > 4096 ||
    !URL.canParse(url) ||
    !['http:', 'https:'].includes(new URL(url).protocol)
  )
    return Response.json(
      { error: 'Provide an HTTP or HTTPS article URL from the feed.' },
      { status: 400 }
    )
  const db = runtime()
  const missing = () =>
    Response.json({ error: 'Article not found in this publication.' }, { status: 404 })
  const expired = () => Response.json({ error: 'Publication expired.' }, { status: 409 })
  if (!db) return params.has('version') && params.get('version') !== 'empty' ? expired() : missing()
  return db.transaction(() => {
    const publication = current(db)
    const version = params.get('version') ?? publication.version
    if (version !== publication.version && version !== publication.previous) return expired()
    const article = db
      .query<{ payload: string }, [string, string]>(
        'SELECT a.payload FROM publications p JOIN positions i ON i.slot=p.slot JOIN articles a ON a.id=i.article WHERE p.version=? AND a.url=? LIMIT 1'
      )
      .get(version, url)
    return article ? Response.json(redistribute(JSON.parse(article.payload))) : missing()
  })()
}
