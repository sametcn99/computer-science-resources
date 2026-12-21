import { readJsonBody } from '../../request-json'
import { origin } from '../../shared'
import { parse } from '../../metrics/input'
import { enabled, excluded, failure, health, limited, local, write } from '../../metrics/store'
export async function POST(req: Request) {
  const reply = (status: number) => new Response(null, { status })
  if (!enabled()) return reply(204)
  const source = req.headers.get('origin')
  if (
    !source ||
    !(
      source === origin ||
      source === new URL(req.url).origin ||
      (req.headers.get('sec-fetch-site') === 'same-origin' &&
        URL.parse(source)?.host === req.headers.get('host'))
    ) ||
    (req.headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin'
  )
    return reply(403)
  if (limited()) return reply(429)
  if (!req.headers.get('content-type')?.startsWith('application/json') || !req.body)
    return reply(400)
  const body = await readJsonBody(req, 1024)
  if ('status' in body) return reply(body.status)
  const input = parse(body.data, req.headers)
  if (!input) return reply(400)
  let db: ReturnType<typeof local> | undefined
  try {
    db = local()
    if (excluded(req)) {
      health(db, 'filtered')
      return reply(204)
    }
    return reply(write(db, input.id, input.points))
  } catch {
    return reply(failure(db))
  }
}
