import { runtime } from '../data/runtime'
import { workerStatus } from '../data/worker-status'
import { runRSS } from './refresh-rss'
import { runMetadata } from './metadata-worker'

if (Bun.argv.includes('--health')) {
  const db = runtime()
  if (!db || !workerStatus(db).healthy) {
    console.error('Waiting for worker heartbeats and RSS publication')
    process.exitCode = 1
  }
} else {
  await Promise.all([runRSS(), runMetadata()])
}
