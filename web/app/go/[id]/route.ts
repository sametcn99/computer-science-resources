import { article } from '../../rss/article'
import { expired } from '../../rss/expired'
import { count } from '../../rss/metrics'
import { referralUrl } from '../../shared'
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const post = article(id)
  if (!post) return expired(id) ?? new Response(null, { status: 404 })
  const via = new URL(request.url).searchParams.get('via')
  const channel = via === 'discord' || via === 'telegram' ? via : undefined
  const headers = new Headers({
    Location: referralUrl(
      post.publisherUrl ?? post.url,
      channel ?? 'rss',
      channel ? 'read_article' : 'article_detail'
    ),
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer'
  })
  count(request, post, channel ?? 'detail', undefined, headers)
  return new Response(null, { status: 302, headers })
}
