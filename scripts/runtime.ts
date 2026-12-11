import { Database } from 'bun:sqlite'
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { storage } from '../data/runtime'
import { schema } from '../app/search-db/common'
import { metadataSchema } from '../data/metadata'

const tables =
  `
    CREATE TABLE IF NOT EXISTS feeds(
      url TEXT PRIMARY KEY, posts TEXT NOT NULL, etag TEXT, modified TEXT,
      due INTEGER NOT NULL, interval INTEGER NOT NULL DEFAULT 3600000,
      checked INTEGER, success INTEGER, failures INTEGER NOT NULL DEFAULT 0, error TEXT);
    CREATE TABLE IF NOT EXISTS sources(url TEXT PRIMARY KEY, feed TEXT REFERENCES feeds(url), discovery INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS due_feeds ON feeds(due);
    CREATE INDEX IF NOT EXISTS due_sources ON sources(discovery);
    CREATE INDEX IF NOT EXISTS by_feed ON sources(feed);
    CREATE TABLE IF NOT EXISTS publications(slot INTEGER PRIMARY KEY, version TEXT UNIQUE, manifest TEXT, gzip BLOB, facets TEXT);
    CREATE TABLE IF NOT EXISTS articles(id INTEGER PRIMARY KEY, url TEXT, source TEXT, name TEXT, topic TEXT, payload TEXT);
    CREATE TABLE IF NOT EXISTS positions(slot INTEGER, id INTEGER, oldest INTEGER, article INTEGER REFERENCES articles(id), PRIMARY KEY(slot,id)) WITHOUT ROWID;
    CREATE UNIQUE INDEX IF NOT EXISTS by_oldest ON positions(slot,oldest);
    CREATE UNIQUE INDEX IF NOT EXISTS by_article ON positions(article,slot);
    CREATE INDEX IF NOT EXISTS by_source ON articles(source);
    CREATE INDEX IF NOT EXISTS by_topic ON articles(topic);
    CREATE TABLE IF NOT EXISTS jobs(kind TEXT, target TEXT, due INTEGER, failures INTEGER DEFAULT 0, checked INTEGER, success INTEGER, PRIMARY KEY(kind,target)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS jobs_due ON jobs(kind,due);
    CREATE TABLE IF NOT EXISTS worker_state(kind TEXT PRIMARY KEY, heartbeat INTEGER, metrics TEXT);
    CREATE TABLE IF NOT EXISTS job_runs(id INTEGER PRIMARY KEY, kind TEXT, finished INTEGER, duration INTEGER, attempts INTEGER, failures INTEGER);
    CREATE INDEX IF NOT EXISTS recent_runs ON job_runs(kind,id);
    CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY, verified TEXT);
    ` +
  metadataSchema +
  schema

export function openRuntime(root = storage) {
  mkdirSync(root, { recursive: true })
  const path = root + '/csbuddy.sqlite'
  // Only the single worker initializes this volume. Build privately so a failed
  // import can be retried without exposing a partially populated database.
  if (!existsSync(path)) {
    const temp = path + '.import'
    for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(temp + suffix, { force: true })
    const db = new Database(temp, { create: true })
    try {
      db.run('PRAGMA foreign_keys=ON; ' + tables)
      const rss = root + '/rss/rss.sqlite'
      const meta = root + '/metadata/metadata.sqlite'
      const local = root === '.storage'
      const inputs = [
        [existsSync(rss) || !local ? rss : '.rss/rss.sqlite', 'feeds', 'sources'],
        [
          existsSync(meta) || !local ? meta : '.cache/metadata.sqlite',
          'previews',
          'images',
          'icons',
          'ranks',
          'tranco'
        ]
      ]
      if (
        !local &&
        ((existsSync(root + '/rss/public/current.json') && !existsSync(rss)) ||
          (existsSync(root + '/metadata/public/current.sqlite') && !existsSync(meta)))
      )
        throw Error('Missing worker database, refusing empty migration')
      const verified: Record<string, number> = {}
      for (const [file, ...names] of inputs) {
        if (!existsSync(file)) continue
        db.run('ATTACH DATABASE ? AS legacy', [file])
        db.transaction(() => {
          for (const table of names) {
            db.run('INSERT INTO main.' + table + ' SELECT * FROM legacy.' + table)
            const count = db
              .query<{ n: number }, []>('SELECT count(*) n FROM main.' + table)
              .get()!.n
            if (
              db
                .query(
                  'SELECT * FROM legacy.' +
                    table +
                    ' EXCEPT SELECT * FROM main.' +
                    table +
                    ' LIMIT 1'
                )
                .get() ||
              count !==
                db.query<{ n: number }, []>('SELECT count(*) n FROM legacy.' + table).get()!.n
            )
              throw Error('Migration mismatch: ' + table)
            verified[table] = count
          }
        })()
        db.run('DETACH DATABASE legacy')
      }
      if (
        db.query('PRAGMA foreign_key_check').get() ||
        db.query('PRAGMA integrity_check').values()[0][0] !== 'ok'
      )
        throw Error('Runtime integrity failure')
      db.run("INSERT INTO migrations VALUES('unified',?)", [JSON.stringify(verified)])
      console.log('Verified runtime import', JSON.stringify(verified))
    } finally {
      db.close()
    }
    renameSync(temp, path)
  }
  const db = new Database(path, { readwrite: true })
  db.run(
    'PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=NORMAL;'
  )
  return db
}
