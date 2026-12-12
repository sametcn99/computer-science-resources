import { runtime } from '../shared/runtime/database'
import type { Database } from 'bun:sqlite'
import type { Provider } from '../shared/connections'

const hour = 3600000
export function initMetrics(db: Database) {
  if (!db.query("SELECT 1 FROM pragma_table_info('deliveries') WHERE name='attempted'").get())
    db.run('ALTER TABLE deliveries ADD COLUMN attempted INTEGER')
  db.run(`CREATE TABLE IF NOT EXISTS delivery_metrics(
 bucket INTEGER,provider TEXT,attempts INTEGER,errors INTEGER,retries INTEGER,duration INTEGER,
 PRIMARY KEY(bucket,provider))`)
}
export function recordAttempt(
  db: Database,
  provider: Provider,
  ok: boolean,
  retried: boolean,
  ms: number
) {
  const bucket = Math.floor(Date.now() / hour) * hour
  db.run(
    `INSERT INTO delivery_metrics VALUES(?,?,1,?,?,?) ON CONFLICT(bucket,provider)
 DO UPDATE SET attempts=attempts+1,errors=errors+excluded.errors,retries=retries+excluded.retries,duration=duration+excluded.duration`,
    [bucket, provider, +!ok, +retried, ms]
  )
}
export function metrics(db: Database) {
  const now = Date.now()
  const since = Math.floor(now / hour) * hour - 23 * hour
  const worker = runtime()
    ?.query<{ heartbeat: number; workerRssBytes: number | null }, []>(
      "SELECT heartbeat,json_extract(metrics,'$.workerRssBytes') workerRssBytes FROM worker_state WHERE kind='rss'"
    )
    .get()
  const totals = `coalesce(sum(attempts),0) attempts,coalesce(sum(errors),0) errors,coalesce(sum(retries),0) retries,
 round(1.0*sum(errors)/sum(attempts),4) errorRate,round(1.0-1.0*sum(errors)/sum(attempts),4) successRate,
 round(1.0*sum(duration)/sum(attempts),1) meanDurationMs`
  return {
    worker: worker ?? null,
    since,
    now,
    connections: db
      .query(`SELECT count(*) FILTER(WHERE status='active') active,
 count(*) FILTER(WHERE status='pending') pending,
 count(*) FILTER(WHERE status='paused' AND pause_reason='failure') automaticallyPaused FROM connections`)
      .get(),
    queue: db
      .query(
        `SELECT count(*) depth,? - min(created) oldestAgeMs FROM deliveries WHERE status IN ('pending','sending')`
      )
      .get(now),
    total: db.query('SELECT ' + totals + ' FROM delivery_metrics WHERE bucket>=?').get(since),
    providers: db
      .query(
        'SELECT provider,' +
          totals +
          ' FROM delivery_metrics WHERE bucket>=? GROUP BY provider ORDER BY provider'
      )
      .all(since),
    databaseBytes: db
      .query<{ bytes: number }, []>(
        'SELECT page_count*page_size bytes FROM pragma_page_count(),pragma_page_size()'
      )
      .get()!.bytes,
    webhookProcessRssBytes: process.memoryUsage().rss
  }
}
