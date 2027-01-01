import { runtime, schemaVersion } from '../../../../shared/runtime/database'
import { enabled } from '../features'
import { invalid, json } from '../../search-db/common'
import { report } from '../trend-data'

export function GET(request: Request) {
  if (!enabled('trends')) return invalid(404)
  const params = new URL(request.url).searchParams
  const window = params.get('window') ?? '24h'
  const topic = params.get('topic') ?? undefined
  const version = params.get('version') ?? undefined
  const cursor = Number(params.get('cursor') ?? 0)
  if (
    (window !== '24h' && window !== '7d') ||
    !Number.isSafeInteger(cursor) ||
    cursor < 0 ||
    cursor % 12 !== 0 ||
    (params.has('cursor') && !topic) ||
    !!topic !== !!version ||
    (topic?.length ?? 0) > 70 ||
    (version?.length ?? 0) > 512
  )
    return invalid()
  const db = runtime()
  if (!db || schemaVersion(db) < 13) return invalid(503)
  const data = db.transaction(() => report(db, window, topic, cursor, version))()
  if (typeof data === 'number') return invalid(data)
  const tag = '"' + Bun.hash(JSON.stringify(data)).toString(16) + '"'
  const response =
    request.headers.get('If-None-Match') === tag ? new Response(null, { status: 304 }) : json(data)
  response.headers.set('ETag', tag)
  response.headers.set('Cache-Control', 'private, no-cache')
  return response
}
