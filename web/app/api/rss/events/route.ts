import { validId } from '../../../metrics/schema'
import { enabled, rejected, failure, limited } from '../../../metrics/store'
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
    return rejected(403)
  if (limited()) return rejected(429)
  const params = new URL(request.url).searchParams
  const via = browserEvents.find((event) => event === params.get('via'))
  const id = request.headers.get('x-event-id') ?? undefined
  if (!via || (id !== undefined && !validId(id))) return rejected(400)
  if (!enabled()) return new Response(null, { status: 204 })
  try {
    const post = article(params.get('id') ?? '')
    if (!post) return rejected(400)
    return new Response(null, { status: count(request, post, via, id) })
  } catch {
    return new Response(null, { status: failure('failed') })
  }
}
