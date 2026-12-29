import { automation, optedOut } from './traffic'
import type { Delivery, Redirect, Detail, Rejection } from './schema'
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
 CREATE TABLE IF NOT EXISTS metric_details_start(since INTEGER PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS metric_quality_start(since INTEGER PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS metric_publisher_start(since INTEGER PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS metric_start(since INTEGER PRIMARY KEY);`)
  handle.run('INSERT INTO metric_start SELECT ? WHERE NOT EXISTS (SELECT 1 FROM metric_start)', [
    Date.now()
  ])
  handle.run(
    'INSERT INTO metric_quality_start SELECT ? WHERE NOT EXISTS (SELECT 1 FROM metric_quality_start)',
    [Date.now()]
  )
  handle.run(
    'INSERT INTO metric_details_start SELECT ? WHERE NOT EXISTS (SELECT 1 FROM metric_details_start)',
    [Date.now()]
  )
  handle.run(
    'INSERT INTO metric_publisher_start SELECT ? WHERE NOT EXISTS (SELECT 1 FROM metric_publisher_start)',
    [Date.now()]
  )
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
type Outcome = Delivery | Redirect | Detail
function health(handle: Database, state: Outcome, now: number, n = 1) {
  handle.run('INSERT INTO metric_health VALUES(?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n', [
    Math.floor(now / hour),
    'v2.' + state,
    n
  ])
}
// Batch dropped attempts so malformed traffic and throttling cannot cause a write per request.
// Preserve a failed write count across short lock or disk failures, without storing requests.
const pending = new Map<string, { state: Outcome; now: number; n: number }>()
let timer: ReturnType<typeof setTimeout> | undefined
export function note(state: Outcome) {
  if (!enabled()) return
  const now = Date.now()
  const key = state + Math.floor(now / hour)
  const item = pending.get(key)
  if (item) item.n++
  else pending.set(key, { state, now, n: 1 })
  if (!timer) schedule()
}
function schedule() {
  timer = setTimeout(() => {
    timer = undefined
    try {
      const handle = local()
      handle.transaction(() => {
        for (const item of pending.values()) health(handle, item.state, item.now, item.n)
      })()
      pending.clear()
    } catch {
      failure()
      for (const [key, item] of pending) if (Date.now() - item.now > hour) pending.delete(key)
      if (pending.size) schedule()
    }
  }, 1000)
  timer.unref()
}
export function rejected(h: Headers, reason: Rejection, status = 400) {
  note('rejected')
  note(reason)
  if (!optedOut(h) && automation(h) === 'Crawler') note('crawlerRejections')
  return new Response(null, { status })
}
export function filtered(h: Headers) {
  note('filtered')
  if (optedOut(h)) return
  const kind = automation(h)
  if (kind)
    note(
      kind === 'Crawler'
        ? 'filteredCrawler'
        : kind === 'Automation'
          ? 'filteredAutomation'
          : 'filteredPrefetch'
    )
}
let lastError = 0
export function failure(outcome?: 'failed' | 'error') {
  if (Date.now() - lastError > 60000) {
    console.warn('CSBuddy metrics write unavailable')
    lastError = Date.now()
  }
  if (outcome) note(outcome)
  return 503
}
export function write(
  handle: Database,
  id: string | undefined,
  points: Point[],
  extra?: () => void,
  now = Date.now(),
  outcome: 'accepted' | 'counted' = 'accepted'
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
      health(handle, outcome, now)
      return 204
    })
    .immediate()
}
export function excluded(req: Request) {
  return !enabled() || req.method === 'HEAD' || optedOut(req.headers) || !!automation(req.headers)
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
  if (mode === 'document') points.push(['coverage', 'documents'])
  if (campaigns.includes(campaign)) points.push(['campaigns', campaign])
  const cc = h.get('cf-ipcountry') ?? ''
  if (/^[A-Z]{2}$/.test(cc) && cc !== 'XX') points.push(['countries', cc])
  return points
}
