import type { Database } from 'bun:sqlite'
import trancoSnapshot from '../data/tranco.json'
import authoritySnapshot from '../data/openpagescore.json'
import { rankResources } from '../shared/catalog-ranking'
import { registeredDomain } from '../shared/domains'
import { prices } from '../shared/resources'
import type { RankCatalog } from '../shared/runtime/catalog-order'
import { sourceHost } from '../shared/source-runs'
import { rankingCatalog } from './catalog'
import { fetchAuthority } from './metadata/openpagescore'
import { day } from './metadata/schedule'
import { openRuntime } from './runtime'

type Authority = { release: string; scores: string }

export function publishCatalogOrder(db: Database, catalog: RankCatalog, authority?: Authority) {
  const { tranco, ranks } = db.transaction(() => {
    const tranco = db.query<{ id: string }, []>('SELECT id FROM tranco').get()?.id
    const ranks = tranco
      ? new Map(
          db.query('SELECT host,rank FROM ranks ORDER BY host').values() as [string, number][]
        )
      : new Map(Object.entries(trancoSnapshot.ranks))
    return { tranco, ranks }
  })()
  const scores = new Map<string, number>(
    Object.entries(authority ? JSON.parse(authority.scores) : authoritySnapshot.scores)
  )
  const version = Bun.SHA256.hash(
    JSON.stringify([
      'rank-v1',
      catalog.id,
      tranco ?? trancoSnapshot.id,
      authority?.release ?? authoritySnapshot.release,
      [...ranks],
      [...scores]
    ]),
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
    const rows = rankResources(collection.rows, (url) => {
      const host = sourceHost(url)
      const domain = registeredDomain(host)
      return { trancoRank: ranks.get(host) ?? ranks.get(domain), openPageScore: scores.get(domain) }
    })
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

export async function runCatalogRanking() {
  if (Bun.argv.includes('--init')) return
  const watch = Bun.argv.includes('--watch')
  const catalog = await rankingCatalog()
  const domains = [
    ...new Set(
      catalog.collections.flatMap(({ rows }) =>
        rows.map(({ url }) => registeredDomain(sourceHost(url)))
      )
    )
  ].sort()
  const db = openRuntime()
  let retryAfter = 0
  try {
    do {
      try {
        let authority = db
          .query<Authority & { catalog: string; checked: number }, []>(
            'SELECT * FROM catalog_authority WHERE id=1'
          )
          .get()
        publishCatalogOrder(db, catalog, authority ?? undefined)
        if (
          Date.now() >= retryAfter &&
          (authority?.catalog !== catalog.id || authority.checked < Date.now() - 7 * day)
        ) {
          try {
            const snapshot = await fetchAuthority(domains)
            authority = {
              catalog: catalog.id,
              checked: Date.now(),
              release: snapshot.release,
              scores: JSON.stringify(snapshot.scores)
            }
            db.run('REPLACE INTO catalog_authority VALUES(1,?,?,?,?)', [
              authority.catalog,
              authority.release,
              authority.checked,
              authority.scores
            ])
            publishCatalogOrder(db, catalog, authority)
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
