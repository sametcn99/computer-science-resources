import { counts } from '../counts'
export const dynamic = 'force-static'
export function GET() {
  return Response.json(counts, { headers: { 'X-Robots-Tag': 'noindex' } })
}
