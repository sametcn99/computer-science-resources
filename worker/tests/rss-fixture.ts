import { hackerNews } from '../rss/hacker-news'
import { catalogSources } from '../catalog'
import { existsSync } from 'node:fs'
import { openStore, publish } from '../rss/store'

// Small deterministic offline dataset for integration tests. Never update an existing store.
export async function fixture(root: string, now: number) {
  if (existsSync(root + '/csbuddy.sqlite')) throw Error('Fixture requires an unused RSS directory')
  const rows = await catalogSources()
  const db = openStore(root, rows, now)
  const sample = rows.filter((row) => !hackerNews.has(row.url)).slice(0, 5)
  for (const [group, row] of sample.entries()) {
    const url = 'https://example.org/feed/' + group
    const rows = Array.from({ length: 20 }, (_, index) => {
      const n = group * 20 + index
      // Two long runs followed by interleaved publishers exercise grouped cursor boundaries.
      const position = group < 2 ? n : 40 + index * 3 + group - 2
      return {
        title: 'Offline test article ' + n,
        url: 'https://example.org/articles/' + n,
        summary: 'Python and JavaScript examples',
        published: new Date(now - 60000 * (position + 1)).toISOString()
      }
    })
    db.run('INSERT INTO feeds(url,posts,due) VALUES(?,?,?)', [url, JSON.stringify(rows), now])
    db.run('UPDATE sources SET feed=? WHERE url=?', [url, row.url])
  }
  publish(db)
  return db
}
if (import.meta.main) {
  if (!Bun.env.CSBUDDY_STORAGE) throw Error('Set CSBUDDY_STORAGE to a temporary test directory')
  const db = await fixture(Bun.env.CSBUDDY_STORAGE, Date.now())
  db.close()
}
