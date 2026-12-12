import { browserEvents } from '../../../rss/events'
import { article } from '../../../rss/article'
import { count } from '../../../rss/metrics'
import { origin } from '../../../shared'
export function POST(request: Request) {
  const source = request.headers.get('origin')
  if (
    !source ||
    (![origin, new URL(request.url).origin].includes(source) &&
      !(
        request.headers.get('sec-fetch-site') === 'same-origin' &&
        URL.parse(source)?.host === request.headers.get('host')
      )) ||
    (request.headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin'
  )
    return new Response(null, { status: 403 })
  const params = new URL(request.url).searchParams
  const post = article(params.get('id') ?? '')
  const via = browserEvents.find((event) => event === params.get('via'))
  if (!post || !via) return new Response(null, { status: 400 })
  count(request, post, via)
  return new Response(null, { status: 204 })
}
