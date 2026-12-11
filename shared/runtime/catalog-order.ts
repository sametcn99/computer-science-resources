import { runtime, schemaVersion } from './database'

export type RankCatalog = {
  id: string
  collections: {
    base: string
    rows: { url: string; price: string }[]
    priceRoutes?: boolean
  }[]
}

export function currentCatalogOrder(catalog: string) {
  const db = runtime()
  if (db && schemaVersion(db) >= 2)
    return db
      .query<{ version: string }, [string]>(
        'SELECT version FROM catalog_rank_active WHERE catalog=?'
      )
      .get(catalog)?.version
}

export function hasCatalogOrder(catalog: string, version: string, base: string) {
  const db = runtime()
  return !!(
    db &&
    schemaVersion(db) >= 2 &&
    db
      .query(
        'SELECT 1 FROM catalog_rank_order JOIN catalog_rank_sets USING(version) WHERE catalog=? AND version=? AND base=?'
      )
      .get(catalog, version, base)
  )
}

export function catalogOrder(catalog: string, version: string, base: string) {
  const db = runtime()
  if (db && schemaVersion(db) >= 2)
    return db
      .query<{ urls: string }, [string, string, string]>(
        'SELECT urls FROM catalog_rank_order JOIN catalog_rank_sets USING(version) WHERE catalog=? AND version=? AND base=?'
      )
      .get(catalog, version, base)?.urls
}
