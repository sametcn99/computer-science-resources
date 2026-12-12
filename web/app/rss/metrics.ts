import { countsFor } from '../../../shared/rss/ranking'
import type { BrowserEvent } from './events'
import type { Database } from 'bun:sqlite'
import { database } from '../search-db/common'
import { storage } from '../../../shared/runtime/database'
import type { Post } from '../../../shared/rss/posts'

let db: Database | undefined
const hour = 3600000
function counters() {
  if (db) return db
  const handle = database(process.env.CSBUDDY_OUTBOUND_DB ?? storage + '/outbound.sqlite')
  try {
    handle.run(`PRAGMA busy_timeout=150; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS counts(article TEXT,bucket INTEGER,event TEXT,via TEXT,expires INTEGER,n INTEGER,
 PRIMARY KEY(article,bucket,event,via)) WITHOUT ROWID;
 CREATE INDEX IF NOT EXISTS expiry ON counts(expires);`)
    handle.run('DELETE FROM counts WHERE expires<=?', [Date.now()])
    db = handle
    return handle
  } catch (error) {
    handle.close()
    throw error
  }
}
export function purge(now = Date.now()) {
  try {
    counters().run('DELETE FROM counts WHERE expires<=?', [now])
  } catch {
    console.warn('RSS counter cleanup unavailable')
  }
}
export function count(request: Request, post: Post, via: 'telegram' | 'detail' | BrowserEvent) {
  const headers = request.headers
  if (
    !post.articleId ||
    !post.expiresAt ||
    post.expiresAt <= Date.now() ||
    request.method === 'HEAD' ||
    /bot|spider|crawl|preview|slurp|facebookexternalhit|headless|unfurl/i.test(
      headers.get('user-agent') ?? ''
    ) ||
    /prefetch|preview/i.test(
      [headers.get('purpose'), headers.get('sec-purpose'), headers.get('x-purpose')].join(' ')
    ) ||
    headers.has('next-router-prefetch')
  )
    return
  try {
    counters().run(
      `INSERT INTO counts VALUES(?,?,?,?,?,1) ON CONFLICT(article,bucket,event,via) DO UPDATE SET n=n+1`,
      [
        post.articleId,
        Math.floor(Date.now() / hour),
        via === 'view' || via === 'share' || via === 'save' ? via : 'open',
        via,
        post.expiresAt
      ]
    )
  } catch {
    /* Never block navigation on analytics. */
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
      .query<{ saves: number; shares: number }, [string, number]>(`
      SELECT coalesce(sum(n) FILTER (WHERE event='save'),0) AS saves,
             coalesce(sum(n) FILTER (WHERE event='share'),0) AS shares
      FROM counts WHERE article=? AND expires>?`)
      .get(id, now)
  } catch {
    return null
  }
}
