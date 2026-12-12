import { runtime } from '../../../../../../shared/runtime/database'
export function GET(req: Request) {
  const param = new URL(req.url).searchParams.get('after')
  const after = Number(param)
  if (!Number.isSafeInteger(after) || after < 0) return new Response(null, { status: 400 })
  const db = runtime()
  if (!db) return new Response(null, { status: 503 })
  const { first, last } = db
    .query<{ first: number; last: number }, []>(
      'SELECT (SELECT min(sequence) FROM rss_events) first,max(sequence) last FROM rss_events'
    )
    .get()!
  const reset = !!param && (after > last || after < first - 1)
  const events =
    param && !reset
      ? db
          .query<{ sequence: number; payload: string; discovered: number }, [number]>(
            'SELECT sequence,payload,discovered FROM rss_events WHERE sequence>? ORDER BY sequence LIMIT 100'
          )
          .all(after)
          .map((e) => ({ ...e, payload: JSON.parse(e.payload) }))
      : []
  return Response.json(
    { reset, latest: last ?? 0, events },
    {
      headers: {
        'Cache-Control': 'public, max-age=30',
        'X-CSBuddy-Connections': '3',
        ...(/^[a-f0-9]{40}$/.test(process.env.SOURCE_COMMIT ?? '')
          ? { 'X-CSBuddy-Revision': process.env.SOURCE_COMMIT! }
          : {})
      }
    }
  )
}
