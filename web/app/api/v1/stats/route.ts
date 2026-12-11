import { all, sections } from '../../../catalog'
import { prices } from '../../../shared'
export const dynamic = 'force-static'
export function GET() {
  return Response.json({
    resources: all.length,
    categories: sections.length,
    topics: sections.reduce((n, c) => n + c.topics.length, 0),
    byPrice: Object.fromEntries(
      prices.map((price) => [price, all.filter((row) => row.price === price).length])
    )
  })
}
