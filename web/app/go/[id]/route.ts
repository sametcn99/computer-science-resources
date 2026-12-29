import { article } from '../../rss/article'
import { expired } from '../../rss/expired'
import { count } from '../../rss/metrics'
import { referralUrl } from '../../shared'
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const post = article(id)
  if (!post) return expired(id) ?? new Response(null, { status: 404 })
  const sources = new URL(request.url).searchParams.getAll('via')
  const via = sources.length === 1 ? sources[0] : undefined
  const channel = via === 'discord' || via === 'telegram' ? via : undefined
  const source = channel ?? (via === 'detail' ? 'detail' : 'unknown')
  const headers = new Headers({
    Location: referralUrl(
      post.publisherUrl ?? post.url,
      channel ?? 'rss',
      channel ? 'read_article' : source === 'detail' ? 'article_detail' : undefined
    ),
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer'
  })
  count(request, post, source, undefined, headers)
  return new Response(null, { status: 302, headers })
}
