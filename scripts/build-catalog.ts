import { exportIcons } from './export-icons'
import { mkdirSync, renameSync, rmSync } from 'node:fs'
import { serialize, deserialize } from 'node:v8'
import { deepStrictEqual } from 'node:assert'
import * as catalog from '../app/catalog-source'
import { buildCatalog } from '../app/search-db/build'

exportIcons()
mkdirSync('.search', { recursive: true })
const snapshot = Bun.zstdCompressSync(serialize({ ...catalog }), { level: 6 })
const restored = deserialize(Bun.zstdDecompressSync(snapshot))
deepStrictEqual(restored, { ...catalog })
const tmp = '.search/resources.tmp'
rmSync(tmp, { force: true })
const db = buildCatalog(tmp)
db.close()
await Bun.write('.search/catalog.tmp', snapshot)
renameSync(tmp, '.search/resources.sqlite')
renameSync('.search/catalog.tmp', '.search/catalog.zst')
console.log(
  'Compiled',
  catalog.all.length,
  'resources and',
  catalog.pages.size,
  'pages into',
  snapshot.length,
  'bytes plus the search index.'
)
