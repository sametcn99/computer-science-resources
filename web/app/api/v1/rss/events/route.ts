import { redistribute, policyVersion } from '../../../../../../shared/rss/rights'
import { runtime } from '../../../../../../shared/runtime/database'
export function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const param = params.get('after')
  const after = Number(param)
  if (!Number.isSafeInteger(after) || after < 0) return new Response(null, { status: 400 })
  const db = runtime()
  if (!db) return new Response(null, { status: 503 })
  return db.transaction(() => {
    const version = policyVersion(db)
    const policy =
      version && params.has('policy') && params.get('policy') !== version
        ? db.query<{ config: string }, []>('SELECT config FROM rss_policy WHERE id=1').get()?.config
        : undefined
    const { first, last } = db
      .query<{ first: number; last: number }, []>(
        'SELECT (SELECT min(sequence) FROM rss_events) first,max(sequence) last FROM rss_events'
      )
      .get()!
    const reset = !!param && (after > last || after < first - 1)
    const events =
      param && !reset
        ? db
            .query<{ sequence: number; payload: string; discovered: number }, [number, string]>(
              "SELECT sequence,payload,discovered FROM rss_events WHERE sequence>? AND json_extract(payload,'$.published')>? ORDER BY sequence LIMIT 100"
            )
            .all(after, new Date(Date.now() - 2592000000).toISOString())
            .map((e) => ({ ...e, payload: redistribute(JSON.parse(e.payload)) }))
        : []
    return Response.json(
      { reset, latest: last ?? 0, events, ...(policy ? { policy: JSON.parse(policy) } : {}) },
      {
        headers: {
          'Cache-Control': 'no-store',
          'X-CSBuddy-Connections': '3',
          ...(/^[a-f0-9]{40}$/.test(process.env.SOURCE_COMMIT ?? '')
            ? { 'X-CSBuddy-Revision': process.env.SOURCE_COMMIT! }
            : {})
        }
      }
    )
  })()
}
