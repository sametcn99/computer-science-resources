import {
  clean,
  dimensions,
  excluded,
  filtered,
  enabled,
  note,
  failure,
  initialize,
  write,
  type Point
} from '../metrics/store'
import { redirectKind, optedOut } from '../metrics/traffic'
import { policyVersion } from '../../../shared/rss/rights'
import { countsFor } from '../../../shared/rss/ranking'
import type { BrowserEvent } from './events'
import type { Database } from 'bun:sqlite'
import { database } from '../search-db/common'
import { runtime, storage } from '../../../shared/runtime/database'
import type { Post } from '../../../shared/rss/posts'

let db: Database | undefined
const hour = 3600000
export function counters() {
  if (db) return db
  const handle = database(process.env.CSBUDDY_OUTBOUND_DB ?? storage + '/outbound.sqlite')
  try {
    handle.run(`PRAGMA busy_timeout=150; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS counts(article TEXT,bucket INTEGER,event TEXT,via TEXT,expires INTEGER,n INTEGER,
 PRIMARY KEY(article,bucket,event,via)) WITHOUT ROWID;
 CREATE INDEX IF NOT EXISTS expiry ON counts(expires);`)
    handle.run('DELETE FROM counts WHERE expires<=?', [Date.now()])
    db = initialize(handle)
    return handle
  } catch (error) {
    handle.close()
    throw error
  }
}
let lastPolicy: string | undefined
export function purge(now = Date.now()) {
  try {
    const db = counters()
    clean(db, now)
    db.run('DELETE FROM counts WHERE expires<=?', [now])
    const source = runtime()
    const version = source && policyVersion(source)
    if (!source || !version || version === lastPolicy) return
    // The app owns counters. Never mount them writable in the RSS worker.
    const ids = db
      .query<{ article: string }, []>('SELECT DISTINCT article FROM counts')
      .all()
      .map((r) => r.article)
    if (ids.length) {
      const removed = source
        .query<{ id: string }, [string]>(`SELECT value id FROM json_each(?) j WHERE NOT EXISTS
       (SELECT 1 FROM rss_events WHERE json_extract(payload,'$.articleId')=j.value)`)
        .all(JSON.stringify(ids))
      if (removed.length)
        db.run('DELETE FROM counts WHERE article IN (SELECT value FROM json_each(?))', [
          JSON.stringify(removed.map((r) => r.id))
        ])
    }
    lastPolicy = version
  } catch {
    console.warn('RSS counter cleanup unavailable')
  }
}
export function count(
  request: Request,
  post: Post,
  via: 'discord' | 'telegram' | 'detail' | BrowserEvent,
  id?: string
) {
  const article = post.articleId,
    expires = post.expiresAt
  if (!article || !expires || expires <= Date.now() || !enabled()) return 204
  const redirect = via === 'detail' || via === 'telegram' || via === 'discord'
  if (redirect) {
    if (optedOut(request.headers)) return 204
    const kind = redirectKind(request)
    if (kind !== 'counted') {
      note(kind)
      return 204
    }
  } else if (excluded(request)) {
    filtered(request.headers)
    return 204
  }
  const event = via === 'view' || via === 'share' || via === 'save' ? via : 'open'
  const points: Point[] = [['events', 'rss_' + event]]
  const h = request.headers
  if (event === 'view')
    points.push(
      ['views', 'RSS articles'],
      ['coverage', 'articleViews'],
      ...dimensions(
        h,
        h.get('x-view-source') ?? '',
        h.get('x-view-campaign') ?? '',
        h.get('x-view-mode') ?? ''
      )
    )
  if (via === 'detail') points.push(['coverage', 'detailClicks'])
  if (event === 'open') points.push(['clicks', 'RSS ' + via])
  try {
    const handle = counters()
    return write(
      handle,
      id,
      points,
      () => {
        handle.run(
          'INSERT INTO counts VALUES(?,?,?,?,?,1) ON CONFLICT(article,bucket,event,via) DO UPDATE SET n=n+1',
          [
            article,
            Math.floor(Date.now() / hour),
            event,
            event === 'view' ? 'native' : via,
            expires
          ]
        )
      },
      Date.now(),
      redirect ? 'counted' : 'accepted'
    )
  } catch {
    return failure(redirect ? 'error' : 'failed')
  }
}
export function ranking(window: string, now = Date.now()) {
  try {
    return countsFor(counters(), window, now)
  } catch {
    return []
  }
}

export function articleActivity(id: string, now = Date.now()) {
  try {
    return counters()
      .query<{ opens: number; saves: number; shares: number }, [string, number]>(`
      SELECT coalesce(sum(n) FILTER (WHERE event IN ('open','view')),0) AS opens,
             coalesce(sum(n) FILTER (WHERE event='save'),0) AS saves,
             coalesce(sum(n) FILTER (WHERE event='share'),0) AS shares
      FROM counts WHERE article=? AND expires>?`)
      .get(id, now)
  } catch {
    return null
  }
}
