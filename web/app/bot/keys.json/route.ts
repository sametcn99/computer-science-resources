import { botKeys } from '../status'
export const dynamic = 'force-dynamic'
export function GET() {
  return Response.json(
    { keys: botKeys() },
    { headers: { 'Content-Type': 'application/jwk-set+json', 'Cache-Control': 'no-store' } }
  )
}
