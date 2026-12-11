import type { Database } from 'bun:sqlite'
import { runtime, schemaVersion } from './runtime'
import { current } from '../app/rss/publication'

type Loop = { kind: string; heartbeat: number; metrics: string }
type Run = { finished: number; duration: number; attempts: number; failures: number }
type Queue = {
  kind: string
  total: number
  checked: number
  failed: number
  due: number
  next: number | null
  lastSuccess: number | null
}
export function workerStatus(db: Database, now = Date.now()) {
  return db.transaction(() => {
    const loops = db.query<Loop, []>('SELECT * FROM worker_state').all()
    function loop(kind: string) {
      const row = loops.find((r) => r.kind === kind)
      const last = db
        .query<Run, [string]>(
          'SELECT finished,duration,attempts,failures FROM job_runs WHERE kind=? ORDER BY id DESC LIMIT 1'
        )
        .get(kind)
      return {
        healthy: !!row && now - row.heartbeat < 900000,
        heartbeat: row?.heartbeat ?? null,
        last,
        metrics: row ? JSON.parse(row.metrics) : null
      }
    }
    const rss = loop('rss'),
      metadata = loop('metadata')
    const publication = current(db)
    const queues = db
      .query<Queue, [number, number]>(`
      SELECT kind,count(*) total,count(checked) checked,total(failures>0) failed,total(due<=?) due,min(due) next,max(success) lastSuccess FROM jobs GROUP BY kind
      UNION ALL SELECT 'feed',count(*),count(checked),total(failures>0),total(due<=?),min(due),max(success) FROM feeds
    `)
      .all(now, now)
    const sources = db
      .query<{ total: number; mapped: number; pending: number }, [number]>(
        'SELECT count(*) total,count(feed) mapped,total(feed IS NULL AND discovery<=?) pending FROM sources'
      )
      .get(now)!
    const counts = db
      .query<{ previews: number; hosts: number; images: number; ranks: number }, []>(`
      SELECT (SELECT count(preview) FROM previews) previews,(SELECT count(*) FROM icons) hosts,
      (SELECT count(*) FROM images) images,(SELECT count(*) FROM ranks) ranks`)
      .get()!
    return {
      asOf: now,
      schemaVersion: schemaVersion(db),
      healthy: rss.healthy && metadata.healthy && publication.count > 0,
      rss,
      metadata,
      queues,
      sources,
      ...counts,
      posts: publication.count,
      published: publication.updated
    }
  })()
}

export type WorkerStatus = ReturnType<typeof workerStatus>
let cached: WorkerStatus | undefined
export function status() {
  if (cached && Date.now() - cached.asOf < 10000) return cached
  const db = runtime()
  if (db) cached = workerStatus(db)
  return cached
}
