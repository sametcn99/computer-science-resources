import { validId } from '../../../metrics/schema'
import { enabled, rejected, failure } from '../../../metrics/store'
import { browserEvents } from '../../../rss/events'
import { article } from '../../../rss/article'
import { count } from '../../../rss/metrics'
import { gate } from '../../../metrics/gate'
export function POST(request: Request) {
  const blocked = gate(request)
  if (blocked) return blocked
  const params = new URL(request.url).searchParams
  const via = browserEvents.find((event) => event === params.get('via'))
  const id = request.headers.get('x-event-id') ?? undefined
  if (!via) return rejected(request.headers, 'invalidEvent')
  if (id !== undefined && !validId(id)) return rejected(request.headers, 'invalidPayload')
  if (!enabled()) return new Response(null, { status: 204 })
  try {
    const post = article(params.get('id') ?? '')
    if (!post) return rejected(request.headers, 'unknownResource')
    return new Response(null, { status: count(request, post, via, id) })
  } catch {
    return new Response(null, { status: failure('failed') })
  }
}
