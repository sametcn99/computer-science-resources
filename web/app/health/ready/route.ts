import { current } from '../../../../shared/rss/publication'
import { catalogDatabase, queryCatalog } from '../../search-db/catalog'

export const dynamic = 'force-dynamic'

export async function GET() {
  let ready = false
  try {
    const result = queryCatalog(await catalogDatabase(), 'python')
    // A restarting worker can still serve its last published snapshot.
    ready =
      !!result?.rows.length && (process.env.CSBUDDY_REQUIRE_RSS !== '1' || current().count > 0)
  } catch {
    // Do not expose database paths or query errors in public probe responses.
  }
  return Response.json(
    { ready, revision: process.env.SOURCE_COMMIT?.match(/^[a-f0-9]{40}$/)?.[0] ?? null },
    {
      status: ready ? 200 : 503,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
    }
  )
}
