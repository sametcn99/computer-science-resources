import { period, summary } from '../../../metrics/summary'
import { enabled } from '../../../metrics/store'
export const dynamic = 'force-dynamic'
export function GET(req: Request) {
  const now = Date.now()
  const range = period(new URL(req.url).searchParams, now)
  if (!range) return new Response(null, { status: 400 })
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  try {
    if (enabled() && process.env.CSBUDDY_DASHBOARD !== '0')
      return Response.json(summary(range, now), { headers })
  } catch {
    /* Never substitute provider data for a missing local reading. */
  }
  return new Response(null, { status: 503, headers })
}
