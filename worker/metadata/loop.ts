import { catalogRevisions, syncRevisions } from '../page-revisions'
import { openRuntime } from '../runtime'
import { sites } from '../catalog'
import { refreshRanks } from './ranks'
import { refreshSites } from './sites'
import { finish, record, seedJobs, type Job } from './schedule'

export async function runMetadata() {
  const concurrency = Number(Bun.env.METADATA_CONCURRENCY ?? 6)
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16)
    throw Error('Invalid METADATA_CONCURRENCY (1–16)')
  const watch = Bun.argv.includes('--watch')
  const db = openRuntime()
  try {
    const catalog = seedJobs(db, await sites())
    if (Bun.env.WORKER_REVISIONS) {
      const { hashes, dates } = await Bun.file(Bun.env.WORKER_REVISIONS).json()
      syncRevisions(db, new Map(hashes), Date.now(), new Map(dates))
    } else if (!Bun.env.WORKER_CATALOG) syncRevisions(db, await catalogRevisions())
    if (Bun.argv.includes('--init')) return
    if (watch) db.run("DELETE FROM worker_state WHERE kind='metadata'")
    do {
      const start = Date.now()
      const signal = AbortSignal.timeout(30000)
      const rank = db
        .query<Job, [number]>("SELECT * FROM jobs WHERE kind='tranco' AND due<=?")
        .get(start)
      const [batch, ranks] = await Promise.all([
        refreshSites(db, catalog, signal, concurrency),
        rank ? refreshRanks(db, signal) : undefined
      ])
      if (rank) finish(db, rank, Date.now(), ranks ? undefined : Error('Tranco unavailable'))
      record(
        db,
        'metadata',
        start,
        batch.attempts + Number(!!rank),
        batch.failures + Number(!!rank && !ranks),
        batch
      )
      if (batch.attempts || rank) console.log('Metadata batch', batch)
      if (watch) {
        const next = db.query<{ due: number }, []>('SELECT min(due) due FROM jobs').get()!.due
        await Bun.sleep(Math.min(300000, Math.max(30000, next - Date.now())))
      }
    } while (watch)
  } finally {
    db.close()
  }
}
