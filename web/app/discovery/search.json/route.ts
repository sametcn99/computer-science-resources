import { articlesOnly, parseQuery } from '../../../../shared/discovery'
import { runtime, schemaVersion } from '../../../../shared/runtime/database'
import { currentCatalogOrder, catalogOrder } from '../../../../shared/runtime/catalog-order'
import { current } from '../../../../shared/rss/publication'
import { catalogOrderId } from '../../catalog'
import { catalogDatabase } from '../../search-db/catalog'
import { invalid, json } from '../../search-db/common'
import { findArticles, findResources } from '../search'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const scope = params.get('scope')
  const cursor = Number(params.get('cursor') ?? 0)
  const version = params.get('version')
  const size = Number(params.get('size') ?? 5)
  const query = (params.get('q') ?? '').trim()
  if (
    !Number.isSafeInteger(cursor) ||
    cursor < 0 ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > 72 ||
    (version?.length ?? 0) > 512 ||
    query.length > 400 ||
    (cursor && !version)
  )
    return invalid()
  let plan: ReturnType<typeof parseQuery>
  try {
    plan = parseQuery(query)
  } catch {
    return invalid()
  }
  if (plan.saved || plan.unread || plan.following) return invalid()
  if (scope === 'resources') {
    if (articlesOnly(plan)) return invalid()
    const catalog = await catalogDatabase()
    const rank = currentCatalogOrder(catalogOrderId)
    const active = rank ?? catalogOrderId
    if (version && version !== active) return invalid(409)
    const ranking = rank ? catalogOrder(catalogOrderId, rank, '/') : undefined
    if (rank && !ranking) return invalid(409)
    return json(findResources(catalog, plan, cursor, size, active, ranking))
  }
  if (scope !== 'articles') return invalid()
  const db = runtime()
  if (!db) return json({ version: 'empty', total: 0, next: null, rows: [] })
  if (schemaVersion(db) < 13) return invalid(503)
  return db.transaction(() => {
    const active = current(db)
    if (version && version !== active.version) return invalid(409)
    return json(findArticles(db, plan, cursor, size, active.version))
  })()
}
