import type { Database } from 'bun:sqlite'
import { deadline, webOrigin } from '../../shared/rss/links'
import { indexNowKey } from '../../shared/rss/search-pages'

type Change = { id: string; digest: string | null }
type Send = (url: string, options: RequestInit) => Promise<Response>

// Compare against the last acknowledged version, including when the event has been deleted.
export function changes(db: Database, now: number) {
  return db
    .query<Change, [number, number]>(`
    SELECT a.id, NULL digest FROM rss_indexnow_sent a
      LEFT JOIN rss_search_visible s ON s.id=a.id AND s.expires>?
      WHERE s.id IS NULL
    UNION ALL
    SELECT s.id,s.digest FROM rss_search_visible s
      LEFT JOIN rss_indexnow_sent a ON a.id=s.id
      WHERE s.expires>? AND s.digest IS NOT a.digest
    LIMIT 500`)
    .all(now, now)
}

export async function notify(db: Database, key: string, send: Send, now = Date.now()) {
  const batch = changes(db, now)
  if (!batch.length) return 0
  const keyLocation = webOrigin + '/indexnow.txt'
  const options = { redirect: 'error', signal: AbortSignal.timeout(8000) } as const
  const proof = await send(keyLocation, options)
  if (proof.status !== 200 || (await proof.text()).trim() !== key)
    throw Error('IndexNow verification failed')
  const urlList = batch.map(({ id }) => {
    if (!deadline(id)) throw Error('Invalid article ID')
    return webOrigin + '/rss/post/' + id
  })
  const response = await send('https://api.indexnow.org/indexnow', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(webOrigin).hostname, key, keyLocation, urlList })
  })
  await response.body?.cancel()
  if (![200, 202].includes(response.status)) throw Error('IndexNow HTTP ' + response.status)
  db.transaction(() => {
    const save = db.query('INSERT OR REPLACE INTO rss_indexnow_sent VALUES(?,?)')
    const remove = db.query('DELETE FROM rss_indexnow_sent WHERE id=?')
    for (const { id, digest } of batch) {
      if (digest) save.run(id, digest)
      else remove.run(id)
    }
  }).immediate()
  return batch.length
}

export function indexNowScheduler() {
  const key = indexNowKey()
  let next = 0
  let failures = 0
  return async (db: Database) => {
    if (!key || webOrigin !== 'https://csbuddy.dev' || Date.now() < next) return
    try {
      const sent = await notify(db, key, fetch)
      if (sent) console.log('IndexNow RSS URLs accepted:', sent)
      failures = 0
      next = Date.now() + 60_000
    } catch {
      // Keep the outstanding diff for the next attempt. Never log the request or proof.
      next = Date.now() + Math.min(3600_000, 60_000 * 2 ** Math.min(6, failures++))
      console.warn('RSS IndexNow delivery failed. Will retry.')
    }
  }
}
