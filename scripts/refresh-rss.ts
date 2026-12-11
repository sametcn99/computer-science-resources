import { storage } from '../data/runtime'
import { record } from './schedule'
import { catalogSources, readSeed, seedPath } from './rss-sources'
import { openStore, poll, publish } from './rss-store'

export async function runRSS() {
  const root = storage
  const concurrency = Number(Bun.env.RSS_REFRESH_CONCURRENCY ?? 8)
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 48)
    throw Error('RSS_REFRESH_CONCURRENCY must be an integer from 1 to 48')
  const seed = Bun.env.RSS_SEED
    ? readSeed(Bun.env.RSS_SEED)
    : {
        rows: await catalogSources(),
        links: (await Bun.file(seedPath).exists())
          ? readSeed(seedPath).links
          : new Map<string, string>()
      }
  const db = openStore(root, seed)
  try {
    if (!Bun.argv.includes('--init')) {
      const watch = Bun.argv.includes('--watch')
      do {
        const start = Date.now()
        const result = await poll(db, concurrency)
        if (result.changed) publish(db)
        if (result.checked || result.discovery) console.log(result)
        record(db, 'rss', start, result.checked + result.discovery, result.failures, result)
        if (!watch) break
        await Bun.sleep(60000)
      } while (watch)
    }
  } finally {
    db.close()
  }
}
if (import.meta.main) await runRSS()
