import { maxQuery, resourceMatches } from '../agent-content'

export function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q')?.trim()
  if (!query || query.length > maxQuery) return Response.json([], { status: 400 })
  return Response.json(resourceMatches(query).slice(0, 5), {
    headers: { 'X-Robots-Tag': 'noindex' }
  })
}
