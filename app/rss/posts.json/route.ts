import { posts } from '../posts'
export const dynamic = 'force-static'
export function GET() {
  return Response.json(posts, { headers: { 'X-Robots-Tag': 'noindex' } })
}
