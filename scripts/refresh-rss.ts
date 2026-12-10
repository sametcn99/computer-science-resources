import { migrateRSS } from './migrate-rss'
import { catalogSources, readSeed, seedPath } from './rss-sources'
import { openStore, poll, publish } from './rss-store'

export async function runRSS() {
  const root = Bun.env.RSS_STORAGE ?? '.rss'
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
  if (Bun.env.RSS_LEGACY_DIR) migrateRSS(Bun.env.RSS_LEGACY_DIR, root)
  const db = openStore(root, seed)
  try {
    if (!Bun.argv.includes('--init')) {
      const watch = Bun.argv.includes('--watch')
      do {
        const result = await poll(db, concurrency)
        if (result.changed) publish(db, root + '/public')
        if (result.checked || result.discovery) console.log(result)
        await Bun.write(root + '/heartbeat', String(Date.now()))
        if (!watch) break
        await Bun.sleep(60000)
      } while (watch)
    }
  } finally {
    db.close()
  }
}
if (import.meta.main) await runRSS()
