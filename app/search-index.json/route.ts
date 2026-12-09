import { all } from '../catalog'

export const dynamic = 'force-static'
export function GET() {
  return Response.json(all, { headers: { 'X-Robots-Tag': 'noindex' } })
}
