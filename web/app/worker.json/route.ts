import { status } from '../../../shared/runtime/worker-status'

export function GET() {
  const data = status()
  return Response.json(data ?? { healthy: false }, {
    status: data?.healthy ? 200 : 503,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  })
}
