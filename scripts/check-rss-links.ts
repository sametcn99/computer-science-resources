import { expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { Database } from 'bun:sqlite'
import { deadline, lifetime, referralUrl, webOrigin } from '../shared/rss/links'
import { message } from '../telegram/message'
import { store } from '../telegram/store'

const root = mkdtempSync(tmpdir() + '/csbuddy-links-')
process.env.CSBUDDY_STORAGE = root
process.env.CSBUDDY_OUTBOUND_DB = root + '/outbound.sqlite'
const { openStore, publish } = await import('../worker/rss/store')
const { current } = await import('../shared/rss/publication')
const { GET } = await import('../web/app/go/[id]/route')
const { POST } = await import('../web/app/api/rss/events/route')
const { searchFeed } = await import('../web/app/rss/query')
const { purge, ranking } = await import('../web/app/rss/metrics')
const now = Date.now()
let clock = now
const queue = store(':memory:', 'test', () => clock)
const url = 'https://example.org/'
const sources = [{ url, feedUrl: url + 'feed', name: 'Publisher', topic: 'Databases' }]
let db = openStore(root, sources, now)
try {
  queue.ingest(db)
  const post = {
    title: 'Indexes',
    url: url + 'article?foo=a%20b&utm_medium=email#heading',
    published: new Date(now - 10000).toISOString(),
    summary: 'Index types'
  }
  db.run('UPDATE feeds SET posts=?', [JSON.stringify([post])])
  publish(db, now)
  const item = current(db).initial[0]
  const id = item.articleId!
  expect(deadline(id)).toBe(now - 10000 + lifetime)
  queue.ingest(db)
  const pending = queue.next()!
  expect(JSON.parse(pending.payload)).toEqual(item)
  queue.finish(pending.id, 123)
  const body = message(item, { silent: true, previews: false })
  expect(body.entities.find((e) => e.type === 'text_link')?.url).toContain('utm_content=title')
  expect(body.reply_markup.inline_keyboard[0]).toMatchObject([
    { text: 'Read article', url: webOrigin + '/go/' + id + '?via=telegram' },
    { text: 'Details' }
  ])
  const signed = url + 'post?X-Amz-Signature=abc#here'
  expect(referralUrl(signed, 'rss', 'reader')).toBe(signed)
  db.close()
  db = openStore(root, sources, now)
  expect(current(db).initial[0].articleId).toBe(id)
  expect(db.query('SELECT sequence FROM rss_events').values()).toEqual([[1]])
  db.run('UPDATE feeds SET posts=?', [
    JSON.stringify([{ ...post, published: new Date(now).toISOString() }])
  ])
  publish(db, now)
  expect(current(db).initial[0].articleId).toBe(id)
  db.run("UPDATE feeds SET posts='[]'")
  publish(db, now)
  const go = (key: string, init?: RequestInit) =>
    GET(new Request(webOrigin + '/go/' + key + '?via=telegram&url=https://other.test', init), {
      params: Promise.resolve({ id: key })
    })
  expect((await go('missing')).status).toBe(404)
  const result = await go(id)
  expect(result.status).toBe(302)
  expect(result.headers.get('location')).toContain('foo=a%20b&utm_medium=email&utm_source=')
  expect(result.headers.get('location')).toEndWith(
    'utm_campaign=telegram&utm_content=read_article#heading'
  )
  await go(id, { method: 'HEAD' })
  await go(id, { headers: { 'User-Agent': 'TelegramBot' } })
  await go(id, { headers: { 'Sec-Purpose': 'prefetch' } })
  const event = (via: string, origin = webOrigin) =>
    POST(
      new Request(webOrigin + '/api/rss/events?id=' + id + '&via=' + via, {
        method: 'POST',
        headers: { origin }
      })
    )
  expect(event('reader', 'https://other.test').status).toBe(403)
  expect(event('reader').status).toBe(204)
  expect(event('view').status).toBe(204)
  const page = await searchFeed(new URLSearchParams('window=7d&q=indexes&topic=Databases')).json()
  expect(page.rows[0].opens).toBe(2)
  expect(searchFeed(new URLSearchParams('window=30d')).status).toBe(400)
  expect(ranking('24h', now + 25 * 3600000)).toHaveLength(0)
  expect(ranking('7d', now + 25 * 3600000)).toHaveLength(1)
  clock = item.expiresAt!
  publish(db, clock)
  queue.purge()
  purge(clock)
  expect(db.query('SELECT count(*) FROM rss_events').values()).toEqual([[0]])
  expect(queue.db.query('SELECT count(*) FROM queue').values()).toEqual([[0]])
  const counts = new Database(process.env.CSBUDDY_OUTBOUND_DB, { readonly: true })
  expect(counts.query('SELECT count(*) FROM counts').values()).toEqual([[0]])
  counts.close()
  expect((await go((now - 1).toString(36) + id.slice(id.indexOf('-')))).status).toBe(410)
  console.log('Verified RSS links, Telegram formatting, anonymous rankings and expiry.')
} finally {
  queue.db.close()
  db.close()
  rmSync(root, { recursive: true, force: true })
}
