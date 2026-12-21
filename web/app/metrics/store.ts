import type { Database } from 'bun:sqlite'
import { database } from '../search-db/common'
import { storage } from '../../../shared/runtime/database'
import { validId, sources, campaigns } from './schema'

export const hour = 3600000
export const day = 24 * hour
export type Point = [metric: string, label: string]
export const enabled = () => process.env.CSBUDDY_METRICS !== '0'
let db: Database | undefined
export function initialize(handle: Database) {
  handle.run(`PRAGMA busy_timeout=150; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS metric_hourly(bucket INTEGER, metric TEXT, label TEXT, n INTEGER, PRIMARY KEY(bucket,metric,label)) WITHOUT ROWID;
 CREATE TABLE IF NOT EXISTS metric_seen(id TEXT PRIMARY KEY, expires INTEGER) WITHOUT ROWID;
 CREATE INDEX IF NOT EXISTS metric_expiry ON metric_seen(expires);
 CREATE TABLE IF NOT EXISTS metric_live(minute INTEGER PRIMARY KEY, n INTEGER);
 CREATE TABLE IF NOT EXISTS metric_health(bucket INTEGER, state TEXT, n INTEGER, PRIMARY KEY(bucket,state)) WITHOUT ROWID;
 CREATE TABLE IF NOT EXISTS metric_start(since INTEGER PRIMARY KEY);`)
  handle.run('INSERT INTO metric_start SELECT ? WHERE NOT EXISTS (SELECT 1 FROM metric_start)', [
    Date.now()
  ])
  // Require a successful write and read before this database can supply a public summary.
  handle
    .transaction(() => {
      handle.run("INSERT OR REPLACE INTO metric_health VALUES(-1,'probe',1)")
      if (
        !handle.query("SELECT n FROM metric_health WHERE bucket=-1 AND state='probe' AND n=1").get()
      )
        throw Error('Counter storage unavailable')
      handle.run("DELETE FROM metric_health WHERE bucket=-1 AND state='probe'")
    })
    .immediate()
  return handle
}
export function local() {
  if (!db)
    db = initialize(database(process.env.CSBUDDY_ANALYTICS_DB ?? storage + '/analytics.sqlite'))
  return db
}
export function clean(handle: Database, now = Date.now()) {
  handle.run('DELETE FROM metric_seen WHERE expires<=?', [now])
  handle.run('DELETE FROM metric_live WHERE minute<?', [Math.floor(now / 60000) - 4])
  const boundary = Math.ceil((now - 90 * day) / hour)
  handle.run('DELETE FROM metric_hourly WHERE bucket<?', [boundary])
  handle.run('DELETE FROM metric_health WHERE bucket<?', [boundary])
}
export function health(handle: Database, state: string, now = Date.now()) {
  handle.run('INSERT INTO metric_health VALUES(?,?,1) ON CONFLICT DO UPDATE SET n=n+1', [
    Math.floor(now / hour),
    state
  ])
}
let lastError = 0
export function failure(handle?: Database) {
  if (Date.now() - lastError > 60000) {
    console.warn('CSBuddy metrics write unavailable')
    lastError = Date.now()
  }
  try {
    if (handle) health(handle, 'failed')
  } catch {
    /* No recursive logging when storage is unavailable. */
  }
  return 503
}
export function write(
  handle: Database,
  id: string | undefined,
  points: Point[],
  extra?: () => void,
  now = Date.now()
) {
  if (id !== undefined && !validId(id)) return 400
  return handle
    .transaction(() => {
      if (
        id &&
        !handle.run('INSERT OR IGNORE INTO metric_seen VALUES(?,?)', [id, now + day]).changes
      ) {
        health(handle, 'duplicate', now)
        return 204
      }
      extra?.()
      const add = handle.query(
        'INSERT INTO metric_hourly VALUES(?,?,?,1) ON CONFLICT DO UPDATE SET n=n+1'
      )
      for (const [key, label] of points) add.run(Math.floor(now / hour), key, label)
      if (points.some(([key]) => key === 'views'))
        handle.run('INSERT INTO metric_live VALUES(?,1) ON CONFLICT DO UPDATE SET n=n+1', [
          Math.floor(now / 60000)
        ])
      health(handle, 'accepted', now)
      return 204
    })
    .immediate()
}
export function excluded(req: Request) {
  const h = req.headers
  return (
    !enabled() ||
    req.method === 'HEAD' ||
    h.get('dnt') === '1' ||
    h.get('sec-gpc') === '1' ||
    h.has('next-router-prefetch') ||
    h.has('rsc') ||
    /bot|spider|crawl|preview|slurp|facebookexternalhit|headless|unfurl/i.test(
      h.get('user-agent') ?? ''
    ) ||
    ['purpose', 'sec-purpose', 'x-purpose'].some((k) => /prefetch|preview/i.test(h.get(k) ?? ''))
  )
}
// Bound request bursts without retaining a per-client key.
let windowStart = 0
let received = 0
export function limited(now = Date.now()) {
  if (now - windowStart >= 1000) {
    received = 0
    windowStart = now
  }
  return ++received > 200
}
export function dimensions(h: Headers, source: string, campaign: string, mode: string): Point[] {
  const ua = h.get('user-agent') ?? ''
  const device = /ipad|tablet|android(?!.*mobile)/i.test(ua)
    ? 'Tablet'
    : /mobi|iphone/i.test(ua)
      ? 'Mobile'
      : 'Desktop / other'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox|FxiOS/.test(ua)
      ? 'Firefox'
      : /Chrome|CriOS/.test(ua)
        ? 'Chrome'
        : /Safari/.test(ua)
          ? 'Safari'
          : 'Other'
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Macintosh/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Other'
  const points: Point[] = [
    ['devices', device],
    ['browsers', browser],
    ['systems', os],
    ['traffic', sources.includes(source) ? source : 'Direct / unknown'],
    ['navigation', mode === 'spa' ? 'Site navigation' : 'Document load']
  ]
  if (campaigns.includes(campaign)) points.push(['campaigns', campaign])
  const cc = h.get('cf-ipcountry') ?? ''
  if (/^[A-Z]{2}$/.test(cc) && cc !== 'XX') points.push(['countries', cc])
  return points
}
