import { catalogSources } from './rss-sources'
import { existsSync } from 'node:fs'
import { openStore, publish } from './rss-store'

// Small deterministic offline dataset for integration tests. Never update an existing store.
export async function fixture(root: string, now: number) {
  if (existsSync(root + '/rss.sqlite') || existsSync(root + '/public/current.json'))
    throw Error('Fixture requires an unused RSS directory')
  const rows = await catalogSources()
  const links = new Map(
    rows.slice(0, 5).map(({ url }, i) => [url, 'https://example.org/feed/' + i])
  )
  const db = openStore(root, { rows, links }, now)
  if (existsSync(root + '/public/current.json'))
    throw Error('Unexpected publication before first poll')
  const feeds = db.query<{ url: string }, []>('SELECT url FROM feeds ORDER BY url LIMIT 5').all()
  for (const [group, { url }] of feeds.entries()) {
    const rows = Array.from({ length: 20 }, (_, index) => {
      const n = group * 20 + index
      return {
        title: 'Offline test article ' + n,
        url: 'https://example.org/articles/' + n,
        summary: 'Python and JavaScript examples',
        published: new Date(now - 60000 * (n + 1)).toISOString()
      }
    })
    db.run('UPDATE feeds SET posts=? WHERE url=?', [JSON.stringify(rows), url])
  }
  publish(db, root + '/public')
  return db
}
if (import.meta.main) {
  if (!Bun.env.RSS_STORAGE) throw Error('Set RSS_STORAGE to a temporary test directory')
  const db = await fixture(Bun.env.RSS_STORAGE, Date.now())
  db.close()
}
