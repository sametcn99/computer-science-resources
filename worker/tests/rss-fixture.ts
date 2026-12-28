import { catalogSources, sites } from '../catalog'
import { existsSync } from 'node:fs'
import { openStore, publish } from '../rss/store'

// Small deterministic offline dataset for integration tests. Never update an existing store.
export async function fixture(root: string, now: number) {
  if (existsSync(root + '/csbuddy.sqlite')) throw Error('Fixture requires an unused RSS directory')
  const rows = await catalogSources()
  const db = openStore(root, rows, now, await sites())
  const unpinned = rows.filter((row) => !row.feedUrl)
  const sample = [
    ...unpinned.filter((row) => !row.subtopic).slice(0, 4),
    rows.find((row) => row.url.startsWith('https://dev.to/') && row.subtopic === 'Databases')!
  ]
  for (const [group, row] of sample.entries()) {
    const url = row.feedUrl ?? 'https://example.org/feed/' + group
    const rows = Array.from({ length: 20 }, (_, index) => {
      const n = group * 20 + index
      // Two long runs followed by interleaved publishers exercise grouped cursor boundaries.
      const position = group < 2 ? n : 40 + index * 3 + group - 2
      return {
        title: 'Offline test article ' + n,
        url: 'https://example.org/articles/' + n,
        summary:
          n === 1
            ? 'Python and JavaScript examples show how to parse a file, validate individual records and handle missing values in a data pipeline. Contact editor@example.org for the sample.'
            : 'Python and JavaScript examples',
        published: new Date(now - 60000 * (position + 1)).toISOString()
      }
    })
    db.run('INSERT OR IGNORE INTO feeds(url,posts,due) VALUES(?, ?, ?)', [url, '[]', now])
    db.run('UPDATE feeds SET posts=?,due=?,checked=?,success=? WHERE url=?', [
      JSON.stringify(rows),
      now,
      now,
      now,
      url
    ])
    db.run('UPDATE sources SET feed=? WHERE url=?', [url, row.url])
  }
  publish(db)
  return db
}
// Seed publisher data only for the production server integration checks.
export const samplePreview = {
  title: 'Publisher <SQL> lessons',
  description: 'Read & practise',
  site: 'Offline publisher'
}

if (import.meta.main) {
  if (!Bun.env.CSBUDDY_STORAGE) throw Error('Set CSBUDDY_STORAGE to a temporary test directory')
  const db = await fixture(Bun.env.CSBUDDY_STORAGE, Date.now())
  const { catalogRevisions, syncRevisions } = await import('../page-revisions')
  const hashes = await catalogRevisions()
  syncRevisions(db, new Map([['/resource/sqlbolt.com', 'previous']]))
  syncRevisions(db, hashes)
  const insert = db.query('INSERT INTO previews(url,preview,checked) VALUES(?,?,?)')
  insert.run('https://sqlbolt.com/', JSON.stringify(samplePreview), Date.now())
  insert.run('https://leetcode.com/', JSON.stringify({ title: 'LeetCode' }), Date.now())
  db.close()
}
