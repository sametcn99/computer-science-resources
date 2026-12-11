import { runtime } from '../shared/runtime/database'
import { workerStatus } from '../shared/runtime/worker-status'
import { runRSS } from './rss/loop'
import { runMetadata } from './metadata/loop'
import { runCatalogRanking } from './catalog-ranking'

if (Bun.argv.includes('--health')) {
  const db = runtime()
  if (!db || !workerStatus(db).healthy) {
    console.error('Waiting for worker heartbeats and RSS publication')
    process.exitCode = 1
  }
} else {
  await Promise.all([runRSS(), runMetadata(), runCatalogRanking()])
}
