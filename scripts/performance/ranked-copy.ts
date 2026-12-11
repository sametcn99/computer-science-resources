import { Database } from 'bun:sqlite'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { rankCatalog } from '../../shared/editorial-catalog'
import { storage } from '../../shared/runtime/database'
import { publishCatalogOrder } from '../../worker/catalog-ranking'
import { openRuntime } from '../../worker/runtime'
import { catalogSources } from '../../worker/catalog'
import { openStore } from '../../worker/rss/store'
import { current } from '../../shared/rss/publication'
import { readOptions } from '../cli-options'

// Take a consistent snapshot even if the source has a WAL. Never migrate the source.
const { flags, positionals } = readOptions([], ['--retain-recent'])
if (positionals.length) throw Error('Unexpected argument ' + positionals[0])
mkdirSync('.performance', { recursive: true })
const db = new Database(storage + '/csbuddy.sqlite', { readonly: true })
const copy = mkdtempSync('.performance/ranked-')
try {
  db.run('VACUUM INTO ?', [copy + '/csbuddy.sqlite'])
} finally {
  db.close()
}
const snapshot = openRuntime(copy)
try {
  console.error('Ranking', publishCatalogOrder(snapshot, rankCatalog))
} finally {
  snapshot.close()
}
if (flags.has('--retain-recent')) {
  const copyDb = openRuntime(copy)
  const updated = current(copyDb).updated
  copyDb.close()
  if (!Number.isFinite(Date.parse(updated))) throw Error('No dated publication')
  // Anchor retention at the publication timestamp, so reruns use the same cutoff.
  const log = console.log
  console.log = console.error
  try {
    const store = openStore(copy, await catalogSources(), Date.parse(updated))
    try {
      console.error('Recent posts', current(store).count)
    } finally {
      store.close()
    }
  } finally {
    console.log = log
  }
}
console.log(copy)
