import { expect } from 'bun:test'
import { Database } from 'bun:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { openRuntime, runtimeV1 } from '../runtime'
import { pageDates } from '../../shared/runtime/page-dates'
import { syncRevisions } from '../page-revisions'
import { schemaVersion } from '../../shared/runtime/database'
import { saveRanks } from '../metadata/store'
import { workerStatus } from '../../shared/runtime/worker-status'
import { seedJobs, record, day, finish, type Job } from '../metadata/schedule'
import { refreshSites } from '../metadata/sites'
import { HttpError } from '../download'
import { fixture } from './rss-fixture'
import { publish } from '../rss/store'
import { current } from '../../shared/rss/publication'

const root = mkdtempSync(tmpdir() + '/csbuddy-runtime-')
const now = Date.now()
try {
  const path = root + '/csbuddy.sqlite'
  const legacy = new Database(path, { create: true })
  legacy.run(runtimeV1)
  legacy.run("INSERT INTO feeds(url,posts,due) VALUES('feed','[]',42)")
  legacy.run(
    "INSERT INTO images VALUES('id',X'010203'); INSERT INTO icons VALUES('example.org','id');"
  )
  legacy.run('DROP TABLE job_runs; DROP INDEX due_sources')
  expect(schemaVersion(legacy)).toBe(0)
  legacy.close()
  const db = openRuntime(root)
  expect(schemaVersion(db)).toBeGreaterThanOrEqual(1)
  expect(db.query('SELECT due FROM feeds').get()).toEqual({ due: 42 })
  expect(db.query("SELECT name FROM sqlite_schema WHERE name='due_sources'").get()).toBeTruthy()
  expect(db.query('SELECT count(*) n FROM job_runs').get()).toEqual({ n: 0 })
  saveRanks(db, 'abc', { 'example.org': 23 })
  const url = 'https://example.org/'
  db.run('INSERT INTO previews VALUES(?,?,?)', [url, '{"title":"Saved"}', now])
  expect(db.query('SELECT hex(webp) AS bytes FROM images').get()).toEqual({ bytes: '010203' })
  expect(db.query('SELECT rank FROM ranks').get()).toEqual({ rank: 23 })
  const addedAt = '2026-05-16T21:47:34Z'
  const rows = [
    { url, name: 'Example', addedAt },
    { url: 'https://other.org/', name: 'Other', addedAt }
  ]
  const dates = () => db.query('SELECT url, added_at FROM resource_dates ORDER BY url').values()
  seedJobs(db, [
    { ...rows[0], addedAt: '2026-05-15T00:00:00Z' },
    { url: 'https://removed.org/', name: 'Removed', addedAt }
  ])
  expect(dates()[0]).toEqual([url, Date.parse('2026-05-15T00:00:00Z')])
  const catalog = seedJobs(db, rows)
  const expectedDates = rows.map((row) => [row.url, Date.parse(row.addedAt)])
  expect(dates()).toEqual(expectedDates)
  seedJobs(db, rows)
  expect(dates()).toEqual(expectedDates)
  expect(() => seedJobs(db, [{ ...rows[0], addedAt: 'bad' }])).toThrow('Invalid addedAt')
  expect(dates()).toEqual(expectedDates)
  seedJobs(db, [
    { ...rows[0], exercise: 'First task' },
    { ...rows[1], exercise: 'Second task' }
  ])
  const tasks = () => db.query('SELECT exercise FROM resource_exercises ORDER BY url').values()
  expect(tasks()).toEqual([['First task'], ['Second task']])
  seedJobs(db, [{ ...rows[0], exercise: 'Revised task' }])
  expect(tasks()).toEqual([['Revised task']])
  seedJobs(db, rows)
  expect(tasks()).toEqual([])
  const original = new Map([
    ['/known', 'a'],
    ['/unknown', 'b'],
    ['/removed', 'c']
  ])
  const firstDay = Date.parse('2026-05-05T12:00:00Z')
  syncRevisions(db, original, now, new Map([['/known', firstDay]]))
  expect([...pageDates(original, db)]).toEqual([['/known', '2026-05-05']])
  const changed = new Map([
    ['/known', 'a'],
    ['/unknown', 'd'],
    ['/new', 'e']
  ])
  syncRevisions(db, changed, Date.parse('2026-05-06T22:15:00Z'))
  syncRevisions(db, changed, now)
  expect(pageDates(changed, db)).toEqual(
    new Map([
      ['/known', '2026-05-05'],
      ['/unknown', '2026-05-07'],
      ['/new', '2026-05-07']
    ])
  )
  expect([...pageDates(original, db)]).toEqual([['/known', '2026-05-05']])
  expect(db.query('SELECT count(*) FROM page_revisions').values()).toEqual([[3]])
  expect(() => syncRevisions(db, new Map())).toThrow()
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
  expect(info.healthy).toBe(false)
  expect(info.rss.healthy && info.metadata.healthy).toBe(true)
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
  record(writer, 'metadata', now, 1, 0)
  record(writer, 'rss', now, 1, 0)
  expect(workerStatus(reader).healthy).toBe(true)
  expect(workerStatus(reader, Date.now() + 900001).healthy).toBe(false)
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
  const before = current(writer)
  writer.run(
    'DROP TABLE discovery_terms; DROP TABLE discovery_facets; DROP TABLE discovery_dates; DROP TABLE rss_story_members; PRAGMA user_version=12'
  )
  writer.close()
  const v13 = openRuntime(base)
  expect(schemaVersion(v13)).toBe(13)
  expect(current(v13)).toEqual(before)
  expect(v13.query('SELECT count(*) FROM discovery_dates').values()).toEqual([[105]])
  expect(
    v13.query("SELECT count(*) FROM discovery_terms WHERE discovery_terms MATCH 'New'").values()
  ).toEqual([[10]])
  v13.run('DROP TABLE resource_history; PRAGMA user_version=4')
  v13.close()
  const v5 = openRuntime(base)
  expect(schemaVersion(v5)).toBe(13)
  expect(v5.query('SELECT count(*) FROM resource_history').values()).toEqual([[0]])
  expect(current(v5)).toEqual(before)
  v5.run('DROP TABLE resource_dates; PRAGMA user_version=3')
  v5.close()
  const fromV3 = openRuntime(base)
  expect(schemaVersion(fromV3)).toBe(13)
  expect(fromV3.query('SELECT count(*) FROM resource_dates').values()).toEqual([[0]])
  expect(current(fromV3)).toEqual(before)
  fromV3.run('UPDATE sources SET discovery=12345 WHERE feed IS NULL')
  fromV3.run('DROP TABLE rss_discovery; PRAGMA user_version=2')
  fromV3.close()
  const migrated = openRuntime(base)
  expect(schemaVersion(migrated)).toBe(13)
  expect(
    migrated.query('SELECT DISTINCT discovery FROM sources WHERE feed IS NULL').values()
  ).toEqual([[1]])
  expect(current(migrated)).toEqual(before)
  migrated.close()
  const legacyRanks = openRuntime(base)
  legacyRanks.run(`
    DROP TABLE rss_discovery;
    DROP TABLE catalog_rank_active;
    DROP TABLE catalog_rank_order;
    DROP TABLE catalog_rank_sets;
    DROP TABLE catalog_authority;
    PRAGMA user_version=1;
  `)
  legacyRanks.close()
  const upgraded = openRuntime(base)
  expect(schemaVersion(upgraded)).toBe(13)
  expect(upgraded.query('SELECT count(*) n FROM catalog_rank_order').get()).toEqual({ n: 0 })
  expect(current(upgraded)).toEqual(before)
  expect(upgraded.query("SELECT count(*) n FROM terms WHERE terms MATCH 'New'").get()).toEqual({
    n: 10
  })
  expect(upgraded.query('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' })
  upgraded.run('PRAGMA user_version=9999')
  upgraded.close()
  expect(() => openRuntime(base)).toThrow(/Unsupported runtime schema/)
  const future = new Database(base + '/csbuddy.sqlite', { readonly: true })
  expect(schemaVersion(future)).toBe(9999)
  expect(current(future)).toEqual(before)
  future.close()

  // A failed migration must roll back both its DDL and its version stamp.
  const broken = new Database(path)
  broken.run(
    "PRAGMA foreign_keys=OFF; PRAGMA user_version=0; DROP TABLE job_runs; INSERT INTO icons VALUES('bad','missing')"
  )
  broken.close()
  expect(() => openRuntime(root)).toThrow(/foreign key/)
  const unchanged = new Database(path, { readonly: true })
  expect(schemaVersion(unchanged)).toBe(0)
  expect(unchanged.query("SELECT name FROM sqlite_schema WHERE name='job_runs'").get()).toBeNull()
  expect(unchanged.query('SELECT due FROM feeds').get()).toEqual({ due: 123 })
  unchanged.close()
  console.log(
    'Verified runtime persistence, retry isolation, heartbeat expiry, read-only snapshots and FTS cleanup.'
  )
} finally {
  rmSync(root, { recursive: true, force: true })
}
