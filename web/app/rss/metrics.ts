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
import { validId } from '../metrics/schema'
import { openWindow } from './open-window'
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
 CREATE INDEX IF NOT EXISTS expiry ON counts(expires);
 CREATE TABLE IF NOT EXISTS recent_opens(article TEXT, token TEXT, expires INTEGER,
 PRIMARY KEY(article,token)) WITHOUT ROWID;
 CREATE INDEX IF NOT EXISTS recent_expiry ON recent_opens(expires);`)
    handle.run('DELETE FROM counts WHERE expires<=?', [Date.now()])
    handle.run('DELETE FROM recent_opens WHERE expires<=?', [Date.now()])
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
    db.run('DELETE FROM recent_opens WHERE expires<=?', [now])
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
      if (removed.length) {
        const keys = JSON.stringify(removed.map((r) => r.id))
        db.transaction(() => {
          db.run('DELETE FROM recent_opens WHERE article IN (SELECT value FROM json_each(?))', [
            keys
          ])
          db.run('DELETE FROM counts WHERE article IN (SELECT value FROM json_each(?))', [keys])
        }).immediate()
      }
    }
    lastPolicy = version
  } catch {
    console.warn('RSS counter cleanup unavailable')
  }
}
export function count(
  request: Request,
  post: Post,
  via: 'discord' | 'telegram' | 'detail' | 'unknown' | BrowserEvent,
  id?: string,
  response = new Headers(),
  now = Date.now()
) {
  const article = post.articleId,
    expires = post.expiresAt
  if (!article || !expires || expires <= now || !enabled()) return 204
  const social = via === 'telegram' || via === 'discord'
  const redirect = social || via === 'detail' || via === 'unknown'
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
  // One button action can produce both a POST and a GET, in either order.
  // Only the browser delivery owns the click, independently of public open credit.
  const points: Point[] = []
  if (redirect) points.push(['publisher_redirects', via])
  else if (event === 'open') {
    if (!id) return 400
    points.push(['clicks', 'RSS ' + via], ['events', 'rss_publisher_click'])
  } else points.push(['events', 'rss_' + event])
  const h = request.headers
  if (event === 'view')
    points.push(
      ['views', 'RSS articles'],
      ['coverage', 'publisherArticleViews'],
      ...dimensions(
        h,
        h.get('x-view-source') ?? '',
        h.get('x-view-campaign') ?? '',
        h.get('x-view-mode') ?? ''
      )
    )
  try {
    const handle = counters()
    const guarded = process.env.CSBUDDY_OPEN_COOLDOWN !== '0'
    const opening = event === 'view' || event === 'open'
    const key = h.get('x-open-key')
    let mark = false
    const status = write(
      handle,
      id,
      points,
      () => {
        if (opening) {
          if (redirect && !social) return
          const activity = social ? 'social_activity' : 'rss_activity'
          if (!guarded) points.push([activity, 'credited'])
          else if (social) {
            const repeat = /(?:^|;\s*)csb_open=1(?:;|$)/.test(h.get('cookie') ?? '')
            points.push([activity, repeat ? 'repeat' : 'credited'])
            if (repeat) return
            mark = true
          } else {
            // Older clients without a key can still contribute click analytics.
            if (!id || !key || !validId(key)) return
            const claimed = handle.run(
              `INSERT INTO recent_opens VALUES(?,?,?)
               ON CONFLICT(article,token) DO UPDATE SET expires=excluded.expires
               WHERE recent_opens.expires<=?`,
              [article, key, Math.min(now + openWindow, expires), now]
            ).changes
            points.push([activity, claimed ? 'credited' : 'repeat'])
            if (!claimed) return
          }
        }
        handle.run(
          'INSERT INTO counts VALUES(?,?,?,?,?,1) ON CONFLICT(article,bucket,event,via) DO UPDATE SET n=n+1',
          [
            article,
            Math.floor(now / hour),
            event,
            event === 'view' ? 'native' : via === 'publisher' ? 'detail' : via,
            expires
          ]
        )
      },
      now,
      redirect ? 'counted' : 'accepted'
    )
    if (status === 204 && mark) {
      const ttl = Math.floor(Math.min(openWindow, expires - now) / 1000)
      response.set(
        'Set-Cookie',
        `csb_open=1; Path=/go/${article}; Max-Age=${ttl}; HttpOnly; Secure; SameSite=Lax`
      )
    }
    if (status === 204 && !redirect && opening) {
      const activity = articleActivity(article, now)
      if (activity) response.set('x-article-opens', String(activity.opens))
      if (key && validId(key) && guarded) {
        const claim = handle
          .query<{ expires: number }, [string, string]>(
            'SELECT expires FROM recent_opens WHERE article=? AND token=?'
          )
          .get(article, key)
        if (claim) response.set('x-open-remaining', String(claim.expires - now))
      }
    }
    return status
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
