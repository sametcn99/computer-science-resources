import { origin } from '../shared'
import type { Rejection } from './schema'
import { limited, note, rejected } from './store'

export function originError(req: Request): Rejection | undefined {
  const h = req.headers
  const source = h.get('origin')
  const site = h.get('sec-fetch-site')
  if (!source) return 'missingOrigin'
  if (source === 'null') return 'nullOrigin'
  if (
    source !== origin &&
    source !== new URL(req.url).origin &&
    !(site === 'same-origin' && URL.parse(source)?.host === h.get('host'))
  )
    return 'originMismatch'
  if (site !== null && site !== 'same-origin') return 'fetchMismatch'
}
export function gate(req: Request) {
  const error = originError(req)
  if (error) return rejected(req.headers, error, 403)
  if (limited()) {
    note('limited')
    return new Response(null, { status: 429 })
  }
}
