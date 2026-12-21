import { readJsonBody } from '../../request-json'
import { gate } from '../../metrics/gate'
import { validate } from '../../metrics/input'
import { enabled, excluded, failure, filtered, rejected, local, write } from '../../metrics/store'
export async function POST(req: Request) {
  const reply = (status: number) => new Response(null, { status })
  if (!enabled()) return reply(204)
  const blocked = gate(req)
  if (blocked) return blocked
  if (!req.headers.get('content-type')?.startsWith('application/json') || !req.body)
    return rejected(req.headers, 'invalidPayload')
  const body = await readJsonBody(req, 1024)
  if ('status' in body) return rejected(req.headers, 'invalidPayload', body.status)
  const input = validate(body.data, req.headers)
  if (typeof input === 'string') return rejected(req.headers, input)
  if (excluded(req)) {
    filtered(req.headers)
    return reply(204)
  }
  try {
    return reply(write(local(), input.id, input.points))
  } catch {
    return reply(failure('failed'))
  }
}
