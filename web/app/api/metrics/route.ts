import { readJsonBody } from '../../request-json'
import { origin } from '../../shared'
import { parse } from '../../metrics/input'
import {
  enabled,
  excluded,
  failure,
  note,
  rejected,
  limited,
  local,
  write
} from '../../metrics/store'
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
    return rejected(403)
  if (limited()) return rejected(429)
  if (!req.headers.get('content-type')?.startsWith('application/json') || !req.body)
    return rejected(400)
  const body = await readJsonBody(req, 1024)
  if ('status' in body) return rejected(body.status)
  const input = parse(body.data, req.headers)
  if (!input) return rejected(400)
  if (excluded(req)) {
    note('filtered')
    return reply(204)
  }
  try {
    return reply(write(local(), input.id, input.points))
  } catch {
    return reply(failure('failed'))
  }
}
