import { runtime, schemaVersion } from '../../../../shared/runtime/database'
import { invalid, json } from '../../search-db/common'
import { calendarData } from '../calendar-data'

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const url = params.get('publisher') ?? ''
  const day = params.get('day') ?? undefined
  const version = params.get('version') ?? undefined
  if (
    !/^https?:\/\//.test(url) ||
    url.length > 4096 ||
    !URL.canParse(url) ||
    (day !== undefined &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0, 10) !== day)) ||
    (version?.length ?? 0) > 512
  )
    return invalid()
  const db = runtime()
  if (!db || schemaVersion(db) < 13) return invalid(503)
  const data = db.transaction(() => calendarData(db, url, day, version))()
  const etag = '"' + Bun.hash(JSON.stringify([url, data])).toString(16) + '"'
  const response =
    request.headers.get('if-none-match') === etag ? new Response(null, { status: 304 }) : json(data)
  response.headers.set('ETag', etag)
  response.headers.set('Cache-Control', 'private, no-cache')
  return response
}
