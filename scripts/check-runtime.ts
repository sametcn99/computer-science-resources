import { expect } from 'bun:test'
import { Database } from 'bun:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { openRuntime } from './runtime'
import { saveRanks } from '../data/metadata'
import { workerStatus } from '../data/worker-status'
import { seedJobs, record, day, finish, type Job } from './schedule'
import { refreshSites } from './refresh-sites'
import { HttpError } from './download'
import { fixture } from './rss-fixture'
import { publish } from './rss-store'
import { current } from '../app/rss/publication'

const root = mkdtempSync(tmpdir() + '/csbuddy-runtime-')
const now = Date.now()
try {
  const db = openRuntime(root)
  db.run("INSERT INTO feeds(url,posts,due) VALUES('feed','[]',42)")
  db.run("INSERT INTO images VALUES('id',X'010203'); INSERT INTO icons VALUES('example.org','id');")
  saveRanks(db, 'abc', { 'example.org': 23 })
  const url = 'https://example.org/'
  db.run('INSERT INTO previews VALUES(?,?,?)', [url, '{"title":"Saved"}', now])
  expect(db.query('SELECT hex(webp) AS bytes FROM images').get()).toEqual({ bytes: '010203' })
  expect(db.query('SELECT rank FROM ranks').get()).toEqual({ rank: 23 })
  const rows = [
    { url, name: 'Example' },
    { url: 'https://other.org/', name: 'Other' }
  ]
  const catalog = seedJobs(db, rows)
  const job = (kind: string, target: string) =>
    db
      .query<Job, [string, string]>('SELECT * FROM jobs WHERE kind=? AND target=?')
      .get(kind, target)!
  expect(job('preview', url).due).toBe(now + 30 * day)
  expect(job('favicon', 'other.org').due).toBe(0)
  db.run("UPDATE jobs SET due=0 WHERE kind='preview'")
  const fail = async () => {
    throw new HttpError(429, '7200')
  }
  const batch = await refreshSites(db, catalog, undefined, 2, fail)
  expect(batch.failures).toBe(3)
  expect(job('preview', url).due).toBeGreaterThanOrEqual(now + 7200000)
  expect(job('favicon', 'other.org').due).toBeGreaterThanOrEqual(now + day)
  expect(db.query('SELECT preview FROM previews WHERE url=?').get(url)).toEqual({
    preview: '{"title":"Saved"}'
  })
  expect(db.query('SELECT id FROM icons').get()).toEqual({ id: 'id' })
  expect((await refreshSites(db, catalog, undefined, 2, fail)).attempts).toBe(0)
  finish(db, job('preview', url), now)
  expect(job('preview', url).failures).toBe(0)
  db.run("UPDATE jobs SET due=0 WHERE kind='favicon' AND target='other.org'")
  expect((await refreshSites(db, catalog, AbortSignal.abort(), 2, fail)).attempts).toBe(0)
  expect(job('favicon', 'other.org').due).toBe(0)
  record(db, 'metadata', now, 3, 3)
  expect(workerStatus(db).healthy).toBe(false)
  record(db, 'rss', now, 1, 0)
  const info = workerStatus(db)
  expect(info.healthy).toBe(true)
  expect(info.metadata.last?.failures).toBe(3)
  expect(JSON.stringify(info)).not.toContain('example.org')
  expect(workerStatus(db, Date.now() + 900001).healthy).toBe(false)
  db.run('UPDATE feeds SET due=123')
  db.close()
  const reopened = openRuntime(root)
  expect(reopened.query('SELECT due FROM feeds').get()).toEqual({ due: 123 })
  expect(reopened.query('SELECT count(*) n FROM jobs').get()).toEqual({ n: 5 })
  reopened.close()
  const base = root + '/test'
  const writer = await fixture(base, now)
  const reader = new Database(base + '/csbuddy.sqlite', { readonly: true })
  const initial = current(reader)
  reader.run('BEGIN')
  expect(current(reader)).toEqual(initial)
  for (let i = 0; i < 2; i++) {
    writer.run(
      "UPDATE feeds SET posts=json_set(posts,'$[0].title',?) WHERE json_array_length(posts)>0",
      ['New ' + i]
    )
    publish(writer)
    expect(current(reader)).toEqual(initial)
    expect(writer.query('SELECT count(*) n FROM publications').get()).toEqual({ n: 2 })
  }
  reader.run('COMMIT')
  expect(current(reader).version).not.toBe(initial.version)
  expect(reader.query('SELECT count(*) n FROM articles').get()).toEqual({ n: 105 })
  expect(reader.query("SELECT count(*) n FROM terms WHERE terms MATCH 'New'").get()).toEqual({
    n: 10
  })
  expect(reader.query('PRAGMA foreign_key_check').get()).toBeNull()
  expect(() => reader.run('DELETE FROM feeds')).toThrow()
  reader.close()
  writer.close()
  console.log(
    'Verified runtime persistence, retry isolation, heartbeat expiry, read-only snapshots and FTS cleanup.'
  )
} finally {
  rmSync(root, { recursive: true, force: true })
}
