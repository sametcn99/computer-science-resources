import { publishKey } from './signing'
import type { Database } from 'bun:sqlite'

let writer: Database | undefined
let nextSweep = 0
export function startCrawler(db: Database) {
  if (writer !== db) publishKey(db)
  writer = db
  const now = Date.now()
  nextSweep = now + 3600000
  db.run('DELETE FROM crawler_wait WHERE until<=?', [now])
  db.run('DELETE FROM crawler_rules WHERE expires<=?', [now])
  db.run("DELETE FROM crawler_daily WHERE day<date('now','-29 days')")
}
export const crawlerDB = () => writer
export function count(
  event: 'requests' | 'robots' | 'blocked' | 'throttled' | 'unchanged' | 'failed'
) {
  if (writer && Date.now() >= nextSweep) startCrawler(writer)
  writer
    ?.query(
      "INSERT INTO crawler_daily(day,event,n) VALUES(date('now'),?,1) ON CONFLICT(day,event) DO UPDATE SET n=n+1"
    )
    .run(event)
}
let revision = 0
export const preferencesVersion = () => revision
export function savePreference(host: string, links: boolean) {
  if (!writer) return
  const result = links
    ? writer.query('INSERT OR IGNORE INTO crawler_links VALUES(?)').run(host)
    : writer.query('DELETE FROM crawler_links WHERE host=?').run(host)
  if (result.changes) revision++
}
