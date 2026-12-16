import { startCrawler } from './crawler-state'
import { runtime } from '../shared/runtime/database'
import { workerStatus } from '../shared/runtime/worker-status'

if (Bun.argv.includes('--health')) {
  const db = runtime()
  if (!db || !workerStatus(db).healthy) {
    console.error('Waiting for worker heartbeats and RSS publication')
    process.exitCode = 1
  }
} else {
  if (!Bun.argv.includes('--init')) startCrawler((await import('./runtime')).openRuntime())
  const { runRSS } = await import('./rss/loop')
  const { runMetadata } = await import('./metadata/loop')
  const { runCatalogRanking } = await import('./catalog-ranking')
  await Promise.all([runRSS(), runMetadata(), runCatalogRanking()])
}
