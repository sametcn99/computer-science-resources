import type { Database } from 'bun:sqlite'
import { rankResources, rankingSignals } from '../shared/catalog-ranking'
import { registeredDomain } from '../shared/domains'
import { prices } from '../shared/resources'
import type { RankCatalog } from '../shared/runtime/catalog-order'
import { sourceHost } from '../shared/source-runs'
import { rankingCatalog } from './catalog'
import { fetchAuthority } from './metadata/openpagescore'
import { day } from './metadata/schedule'
import { openRuntime } from './runtime'

type Authority = { release: string; scores: string; catalog: string; checked: number }

export function rankingData(db: Database) {
  return db.transaction(() => {
    const tranco = db.query<{ id: string }, []>('SELECT id FROM tranco').get()?.id
    const ranks = new Map<string, number>(
      tranco
        ? (db.query('SELECT host,rank FROM ranks ORDER BY host').values() as [string, number][])
        : []
    )
    const authority = db.query<Authority, []>('SELECT * FROM catalog_authority WHERE id=1').get()
    const scores = new Map<string, number>(
      Object.entries(authority ? JSON.parse(authority.scores) : {})
    )
    return { tranco, ranks, authority, scores, signals: rankingSignals(ranks, scores) }
  })()
}

export function publishCatalogOrder(db: Database, catalog: RankCatalog) {
  const { tranco, ranks, authority, scores, signals } = rankingData(db)
  const version = Bun.SHA256.hash(
    JSON.stringify(['rank-v1', catalog.id, tranco, authority?.release, [...ranks], [...scores]]),
    'hex'
  )
  const activate = db.query(
    'INSERT INTO catalog_rank_active VALUES(?,?) ON CONFLICT(catalog) DO UPDATE SET version=excluded.version WHERE version<>excluded.version'
  )
  if (db.query('SELECT 1 FROM catalog_rank_sets WHERE version=?').get(version)) {
    activate.run(catalog.id, version)
    return version
  }
  const orders = new Map<string, string>()
  for (const collection of catalog.collections) {
    const rows = rankResources(collection.rows, signals)
    orders.set(collection.base, JSON.stringify(rows.map(({ url }) => url)))
    if (collection.priceRoutes) {
      for (const price of prices)
        orders.set(
          collection.base + '/' + price,
          JSON.stringify(rows.filter((row) => row.price === price).map(({ url }) => url))
        )
    }
  }
  db.transaction(() => {
    const insert = db.run('INSERT OR IGNORE INTO catalog_rank_sets VALUES(?,?,?)', [
      version,
      catalog.id,
      Date.now()
    ])
    if (!insert.changes) {
      activate.run(catalog.id, version)
      return
    }
    const order = db.query('INSERT INTO catalog_rank_order VALUES(?,?,?)')
    for (const [base, urls] of orders) order.run(version, base, urls)
    activate.run(catalog.id, version)
    db.run(
      'DELETE FROM catalog_rank_active WHERE catalog<>? AND version IN (SELECT version FROM catalog_rank_sets WHERE published < ?)',
      [catalog.id, Date.now() - 7 * day]
    )
    db.run(
      'DELETE FROM catalog_rank_sets WHERE published < ? AND version NOT IN (SELECT version FROM catalog_rank_sets ORDER BY published DESC,rowid DESC LIMIT 16)',
      [Date.now() - 7 * day]
    )
  }).immediate()
  return version
}

export async function refreshAuthority(db: Database, catalog: RankCatalog) {
  const domains = [
    ...new Set(
      catalog.collections.flatMap(({ rows }) =>
        rows.map(({ url }) => registeredDomain(sourceHost(url)))
      )
    )
  ].sort()
  const { release, scores } = await fetchAuthority(domains)
  db.run('REPLACE INTO catalog_authority VALUES(1,?,?,?,?)', [
    catalog.id,
    release,
    Date.now(),
    JSON.stringify(scores)
  ])
  console.log(
    'OpenPageScore',
    release,
    Object.keys(scores).length + '/' + domains.length,
    'domains'
  )
}

export async function runCatalogRanking() {
  if (Bun.argv.includes('--init')) return
  const watch = Bun.argv.includes('--watch')
  const catalog = await rankingCatalog()
  const db = openRuntime()
  let retryAfter = 0
  try {
    do {
      try {
        const authority = db
          .query<Authority, []>('SELECT * FROM catalog_authority WHERE id=1')
          .get()
        publishCatalogOrder(db, catalog)
        if (
          Date.now() >= retryAfter &&
          (authority?.catalog !== catalog.id || authority.checked < Date.now() - 7 * day)
        ) {
          try {
            await refreshAuthority(db, catalog)
            publishCatalogOrder(db, catalog)
          } catch (error) {
            retryAfter = Date.now() + 60 * 60 * 1000
            console.warn(
              'OpenPageScore refresh failed',
              error instanceof Error ? error.message : String(error)
            )
          }
        }
      } catch (error) {
        console.warn(
          'Catalog ranking publication failed',
          error instanceof Error ? error.message : String(error)
        )
        if (!watch) throw error
      }
      if (watch) await Bun.sleep(300000)
    } while (watch)
  } finally {
    db.close()
  }
}
