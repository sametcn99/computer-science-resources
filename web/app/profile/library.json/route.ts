import { all, summaries } from '../../catalog'
import { facets } from '../../../../shared/catalog-facets'
let cache: { value: string; expires: number } | undefined
export function GET() {
  if (!cache || cache.expires < Date.now()) {
    const value = JSON.stringify(
      all.map((r) => {
        return {
          name: r.name,
          url: r.url,
          slug: r.canonicalSlug ?? r.slug,
          price: r.price,
          topic: r.subtopic ?? r.topic,
          labels: facets(r, summaries.get(r.url))
        }
      })
    )
    cache = { value, expires: Date.now() + 300000 }
  }
  return new Response(cache.value, {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=300' }
  })
}
