import { resourceTimestamp } from '../../shared/resources'
import type { Database } from 'bun:sqlite'
import { brands } from '../../shared/brands'
import { retryDelay } from '../retry'

export const day = 86400000
export type Job = {
  kind: 'preview' | 'favicon' | 'tranco'
  target: string
  failures: number
  due: number
}
export type Site = { url: string; name: string; addedAt: string; exercise?: string }
export function seedJobs(db: Database, rows: Site[], now = Date.now()) {
  const hosts = new Map<string, Site>()
  const pages = new Map(rows.map((row) => [row.url, row]))
  const checks = new Map(
    db
      .query<{ url: string; checked: number }, []>('SELECT url,checked FROM previews')
      .all()
      .map((r) => [r.url, r.checked])
  )
  const icons = new Set(
    db
      .query<{ host: string }, []>('SELECT host FROM icons')
      .all()
      .map((r) => r.host)
  )
  const tranco = db.query<{ checked: number }, []>('SELECT checked FROM tranco').get()
  db.transaction(() => {
    // Mirror the complete inventory, including resources excluded from RSS discovery.
    const saveExercise = db.query(`INSERT INTO resource_exercises VALUES(?,?)
      ON CONFLICT(url) DO UPDATE SET exercise=excluded.exercise WHERE exercise<>excluded.exercise`)
    const previous = new Set(
      db
        .query<{ url: string }, []>('SELECT url FROM resource_exercises')
        .all()
        .map((row) => row.url)
    )
    const saveDate = db.query(`INSERT INTO resource_dates(url,added_at) VALUES(?,?)
      ON CONFLICT(url) DO UPDATE SET added_at=excluded.added_at
      WHERE added_at<>excluded.added_at`)
    for (const { url } of db.query<{ url: string }, []>('SELECT url FROM resource_dates').all())
      if (!pages.has(url)) db.query('DELETE FROM resource_dates WHERE url=?').run(url)
    const insert = db.query('INSERT OR IGNORE INTO jobs(kind,target,due,checked) VALUES(?,?,?,?)')
    for (const row of rows) {
      saveDate.run(row.url, resourceTimestamp(row))
      if (row.exercise) saveExercise.run(row.url, row.exercise)
      else if (previous.has(row.url))
        db.query('DELETE FROM resource_exercises WHERE url=?').run(row.url)
      const host = new URL(row.url).hostname
      if (!brands.has(host.replace(/^www\./, '').split('.')[0]) && !hosts.has(host))
        hosts.set(host, row)
      const checked = checks.get(row.url)
      insert.run('preview', row.url, checked ? checked + 30 * day : 0, checked ?? null)
    }
    for (const host of hosts.keys())
      insert.run(
        'favicon',
        host,
        icons.has(host) ? now + Math.floor((30 + Math.random() * 30) * day) : 0,
        icons.has(host) ? now : null
      )
    insert.run('tranco', 'global', tranco ? tranco.checked + day : 0, tranco?.checked ?? null)
    for (const url of checks.keys())
      if (!pages.has(url)) db.query('DELETE FROM previews WHERE url=?').run(url)
    for (const host of icons)
      if (!hosts.has(host)) db.query('DELETE FROM icons WHERE host=?').run(host)
    for (const { kind, target } of db.query<Job, []>('SELECT kind,target FROM jobs').all()) {
      if ((kind === 'preview' && !pages.has(target)) || (kind === 'favicon' && !hosts.has(target)))
        db.query('DELETE FROM jobs WHERE kind=? AND target=?').run(kind, target)
    }
    db.run('DELETE FROM images WHERE id NOT IN (SELECT id FROM icons)')
  })()
  return { hosts, pages }
}
export function finish(db: Database, job: Job, now: number, error?: unknown) {
  const success = error === undefined
  const days = { preview: 30, favicon: 60, tranco: 1 }
  const delay = success
    ? days[job.kind] * day
    : Math.max(
        retryDelay(error, job.failures, now),
        job.kind === 'favicon' ? Math.min(7, 2 ** job.failures) * day : 0
      )
  db.query(
    'UPDATE jobs SET due=?,checked=?,failures=?,success=coalesce(?,success) WHERE kind=? AND target=?'
  ).run(
    now + delay + (success ? Math.floor(Math.random() * 15000) : 0),
    now,
    success ? 0 : job.failures + 1,
    success ? now : null,
    job.kind,
    job.target
  )
}
export function record(
  db: Database,
  kind: string,
  start: number,
  attempts: number,
  failures: number,
  metrics: object = {}
) {
  const now = Date.now()
  db.transaction(() => {
    db.query('INSERT OR REPLACE INTO worker_state VALUES(?,?,?)').run(
      kind,
      now,
      JSON.stringify({ ...metrics, workerRssBytes: process.memoryUsage().rss })
    )
    if (attempts) {
      db.query(
        'INSERT INTO job_runs(kind,finished,duration,attempts,failures) VALUES(?,?,?,?,?)'
      ).run(kind, now, now - start, attempts, failures)
      db.query(
        'DELETE FROM job_runs WHERE kind=? AND id<=(SELECT id FROM job_runs WHERE kind=? ORDER BY id DESC LIMIT 1 OFFSET 1440)'
      ).run(kind, kind)
    }
  })()
}
