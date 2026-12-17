import { current } from '../../../../shared/rss/publication'
import { searchFeed } from '../../rss/query'
import { classifyPost } from '../model'
import type { Post } from '../../../../shared/rss/posts'

// Public, chronological cursor windows. No subscriptions, searches or read
// state are sent by the profile. Respect the same redistribution policy as RSS.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const publication = current()
  const version = params.get('version') ?? publication.version
  if (version !== publication.version) return new Response(null, { status: 409 })
  const after = params.get('after') ?? '0'
  const result = searchFeed(new URLSearchParams({ version, after }), 72)
  if (!result.ok) return result
  const { rows, next }: { rows: Post[]; next: number | null } = await result.json()
  return Response.json(
    {
      version,
      next,
      updated: publication.updated,
      rows: rows.filter((p) => !p.kind).map(classifyPost)
    },
    {
      headers: { 'Cache-Control': 'private, no-cache', 'X-Robots-Tag': 'noindex' }
    }
  )
}
