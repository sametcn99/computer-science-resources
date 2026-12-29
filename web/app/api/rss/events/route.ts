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
  const key = request.headers.get('x-open-key')
  if (key !== null && !validId(key)) return rejected(request.headers, 'invalidPayload')
  if (!via) return rejected(request.headers, 'invalidEvent')
  if (id !== undefined ? !validId(id) : !['share', 'save', 'view'].includes(via))
    return rejected(request.headers, 'invalidPayload')
  if (!enabled()) return new Response(null, { status: 204 })
  try {
    const post = article(params.get('id') ?? '')
    if (!post) return rejected(request.headers, 'unknownResource')
    const headers = new Headers({ 'Cache-Control': 'no-store' })
    const status = count(request, post, via, id, headers)
    return new Response(null, { status, headers })
  } catch {
    return new Response(null, { status: failure('failed') })
  }
}
