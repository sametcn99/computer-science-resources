import { presets } from '../../../../rss/filters'
export const dynamic = 'force-static'
export function GET() {
  return Response.json(presets)
}
