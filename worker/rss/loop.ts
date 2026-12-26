import { indexNowScheduler } from './indexnow'
import { preferencesVersion, startCrawler } from '../crawler-state'
import { storage } from '../../shared/runtime/database'
import { record } from '../metadata/schedule'
import { validateSources } from '../../data/rss-config'
import { rules, reloadRules } from './rules'
import { selectSources, sites } from '../catalog'
import { openStore, poll, publish } from './store'

export async function runRSS() {
  const concurrency = Number(Bun.env.RSS_REFRESH_CONCURRENCY ?? 8)
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 48)
    throw Error('RSS_REFRESH_CONCURRENCY must be an integer from 1 to 48')
  const inventory = await sites()
  validateSources(rules, inventory)
  const open = () => openStore(storage, selectSources(inventory), Date.now(), inventory)
  const sendChanges = indexNowScheduler()
  let db = open()
  let revision = preferencesVersion()
  try {
    if (!Bun.argv.includes('--init')) {
      const watch = Bun.argv.includes('--watch')
      if (watch) db.run("DELETE FROM worker_state WHERE kind='rss'")
      do {
        const start = Date.now()
        if (watch) {
          try {
            if (
              reloadRules(inventory, () => {
                const previous = db
                db = open()
                previous.close()
              })
            )
              console.log('Reloaded RSS rules')
          } catch (error) {
            console.warn('RSS configuration rejected, keeping previous rules', error)
          }
        }
        const result = await poll(db, concurrency)
        const finished = Date.now()
        if (result.changed || db.expiresAt <= finished || revision !== preferencesVersion()) {
          publish(db, finished)
          revision = preferencesVersion()
        }
        if (result.checked || result.discovery) console.log(result)
        record(db, 'rss', start, result.checked + result.discovery, result.failures, result)
        if (!watch) break
        if (db.expiresAt > Date.now() + 8000) await sendChanges(db)
        const wake = Date.now() + (result.backlog ? 5000 : 60000)
        // Expiration must not wait for a slow publisher or the next network poll.
        while (db.expiresAt <= wake) {
          await Bun.sleep(Math.max(0, db.expiresAt - Date.now()))
          publish(db)
        }
        await Bun.sleep(Math.max(0, wake - Date.now()))
      } while (watch)
    }
  } finally {
    db.close()
  }
}
if (import.meta.main && !Bun.argv.includes('--init'))
  startCrawler((await import('../runtime')).openRuntime())
if (import.meta.main) await runRSS()
