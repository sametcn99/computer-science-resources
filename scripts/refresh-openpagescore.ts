import { rankingCatalog } from '../worker/catalog'
import { publishCatalogOrder, refreshAuthority } from '../worker/catalog-ranking'
import { openRuntime } from '../worker/runtime'

const db = openRuntime()
try {
  const catalog = await rankingCatalog()
  await refreshAuthority(db, catalog)
  publishCatalogOrder(db, catalog)
} finally {
  db.close()
}
