import { keyURL } from '../../../../shared/bot-signature'
import { botStats } from '../status'
import { crawlerUserAgent } from '../../../../shared/crawler'
export const dynamic = 'force-dynamic'
export function GET() {
  return Response.json(
    {
      userAgent: crawlerUserAgent,
      verification: { algorithm: 'Ed25519', jwks: keyURL },
      daysUTC: 7,
      totals: botStats()
    },
    { headers: { 'Cache-Control': 'public, max-age=60' } }
  )
}
