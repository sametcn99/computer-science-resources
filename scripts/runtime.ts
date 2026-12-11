import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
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
    ` +
  metadataSchema +
  schema

export function openRuntime(root = storage) {
  mkdirSync(root, { recursive: true })
  const path = root + '/csbuddy.sqlite'
  const db = new Database(path, { create: true })
  db.run(
    'PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=NORMAL;'
  )
  if (!db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='terms'").get())
    db.transaction(() => db.run(tables))()
  return db
}
