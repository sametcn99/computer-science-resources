import { resourceMatches, resourceSuggestion } from '../agent-content'
import { pages, sections } from '../catalog'
import { createSearchIndex, maxQuery, searchRows, suggestName } from '../search'
import { pageSize } from '../shared'

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const base = params.get('collection') ?? '/'
  const collection = pages.get(base)?.collection
  const query = params.get('q')?.trim()
  const requested = Number(params.get('page') ?? 1)
  if (!query || query.length > maxQuery || !Number.isSafeInteger(requested) || requested < 1)
    return new Response(null, { status: 400 })
  if (!collection || collection.base !== base || collection.saved)
    return new Response(null, { status: 404 })

  const index = base === '/' ? undefined : createSearchIndex(collection.rows, sections)
  const rows = index ? searchRows(index, query) : resourceMatches(query)
  const page = Math.min(requested, Math.max(1, Math.ceil(rows.length / pageSize)))
  const suggestion = rows.length
    ? undefined
    : index
      ? suggestName(index, query)
      : resourceSuggestion(query)
  return Response.json(
    { rows: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, suggestion },
    {
      headers: { 'X-Robots-Tag': 'noindex' }
    }
  )
}
