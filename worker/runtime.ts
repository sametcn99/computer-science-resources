import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { storage, schemaVersion } from '../shared/runtime/database'
import { backfillDiscovery, discoveryMigration } from './rss/discovery'
import { ftsSchema } from '../shared/search'

// Version 1 adopts the unversioned installation in place. Append future changes below.
export const runtimeV1 =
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
    CREATE TABLE IF NOT EXISTS previews(url TEXT PRIMARY KEY, preview TEXT, checked INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY, webp BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS icons(host TEXT PRIMARY KEY,id TEXT NOT NULL REFERENCES images(id));
    CREATE TABLE IF NOT EXISTS ranks(host TEXT PRIMARY KEY,rank INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tranco(id TEXT PRIMARY KEY,checked INTEGER NOT NULL);
    ` + ftsSchema

const runtimeV2 = `
  CREATE TABLE IF NOT EXISTS catalog_rank_sets(
    version TEXT PRIMARY KEY, catalog TEXT NOT NULL, published INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS catalog_rank_latest ON catalog_rank_sets(catalog,published DESC);
  CREATE TABLE IF NOT EXISTS catalog_rank_active(
    catalog TEXT PRIMARY KEY, version TEXT NOT NULL REFERENCES catalog_rank_sets(version));
  CREATE TABLE IF NOT EXISTS catalog_rank_order(
    version TEXT REFERENCES catalog_rank_sets(version) ON DELETE CASCADE, base TEXT, urls TEXT NOT NULL,
    PRIMARY KEY(version,base)) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS catalog_authority(
    id INTEGER PRIMARY KEY CHECK(id=1), catalog TEXT NOT NULL, release TEXT NOT NULL,
    checked INTEGER NOT NULL, scores TEXT NOT NULL);
`

const runtimeV3 = `
  CREATE TABLE IF NOT EXISTS rss_discovery(
    source TEXT PRIMARY KEY REFERENCES sources(url) ON DELETE CASCADE,
    misses INTEGER NOT NULL DEFAULT 0, failures INTEGER NOT NULL DEFAULT 0, hints TEXT
  ) WITHOUT ROWID;
  -- Recheck previously unmatched pages once, after explicit preview hints (priority 0).
  UPDATE sources SET discovery=1 WHERE feed IS NULL;
`

const runtimeV4 = `
  CREATE TABLE IF NOT EXISTS resource_dates(
    url TEXT PRIMARY KEY, added_at INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS by_added_at ON resource_dates(added_at DESC);
`

// Keep seen URLs even after removal or RSS expiry. The first snapshot establishes the cutoff.
const runtimeV5 = `
  CREATE TABLE IF NOT EXISTS resource_history(
    url TEXT PRIMARY KEY, first_seen INTEGER NOT NULL, announced_at INTEGER
  ) WITHOUT ROWID;
`

const runtimeV6 = `
 CREATE TABLE IF NOT EXISTS rss_events(sequence INTEGER PRIMARY KEY AUTOINCREMENT,url TEXT UNIQUE,payload TEXT,discovered INTEGER);
 CREATE INDEX IF NOT EXISTS rss_permalink ON rss_events(json_extract(payload,'$.articleId'));
 CREATE INDEX IF NOT EXISTS rss_published ON rss_events(json_extract(payload,'$.published'));
 CREATE INDEX IF NOT EXISTS rss_publisher ON rss_events(json_extract(payload,'$.source.url'),json_extract(payload,'$.published') DESC);
`
const runtimeV7 = `
  CREATE TABLE IF NOT EXISTS resource_exercises(
    url TEXT PRIMARY KEY REFERENCES resource_dates(url) ON DELETE CASCADE, exercise TEXT NOT NULL
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS page_revisions(
    path TEXT PRIMARY KEY, content_hash TEXT NOT NULL, updated_at INTEGER
  ) WITHOUT ROWID;
`
const runtimeV8 = `
  CREATE TABLE IF NOT EXISTS rss_parser_rules(
    feed TEXT PRIMARY KEY REFERENCES feeds(url) ON DELETE CASCADE, digest TEXT NOT NULL
  ) WITHOUT ROWID;
`
const runtimeV9 = `
  CREATE TABLE IF NOT EXISTS rss_removals(kind TEXT, target TEXT, PRIMARY KEY(kind,target)) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS rss_policy(id INTEGER PRIMARY KEY CHECK(id=1), version TEXT NOT NULL, config TEXT NOT NULL);
`
const runtimeV10 = `
CREATE TABLE IF NOT EXISTS crawler_daily(day TEXT,event TEXT,n INTEGER NOT NULL,PRIMARY KEY(day,event)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS crawler_wait(host TEXT PRIMARY KEY,until INTEGER NOT NULL, retry INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS crawler_rules(host TEXT PRIMARY KEY,policy TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS crawler_links(host TEXT PRIMARY KEY);
`
const migrations = [
  runtimeV1,
  runtimeV2,
  runtimeV3,
  runtimeV4,
  runtimeV5,
  runtimeV6,
  runtimeV7,
  runtimeV8,
  runtimeV9,
  runtimeV10,
  'CREATE TABLE IF NOT EXISTS crawler_public_key(id INTEGER PRIMARY KEY CHECK(id=1),kid TEXT NOT NULL,x TEXT NOT NULL)',
  `CREATE TABLE IF NOT EXISTS rss_search(
    sequence INTEGER PRIMARY KEY REFERENCES rss_events(sequence) ON DELETE CASCADE,
    id TEXT NOT NULL, expires INTEGER NOT NULL, reason TEXT NOT NULL, identity TEXT NOT NULL,
    title TEXT NOT NULL, guide TEXT NOT NULL, digest TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS rss_search_identity ON rss_search(identity,reason,sequence);
  CREATE INDEX IF NOT EXISTS rss_search_title ON rss_search(title,reason,sequence);
  CREATE INDEX IF NOT EXISTS rss_search_id ON rss_search(id);
  CREATE TRIGGER IF NOT EXISTS rss_search_changed AFTER UPDATE OF payload ON rss_events
    WHEN OLD.payload IS NOT NEW.payload BEGIN DELETE FROM rss_search WHERE sequence=OLD.sequence; END;
  CREATE VIEW IF NOT EXISTS rss_search_visible AS SELECT s.* FROM rss_search s
    WHERE s.reason='eligible'
    AND NOT EXISTS(SELECT 1 FROM rss_search p WHERE p.identity=s.identity AND p.reason='eligible' AND p.sequence<s.sequence)
    AND NOT EXISTS(SELECT 1 FROM rss_search p WHERE p.title=s.title AND p.reason='eligible' AND p.sequence<s.sequence);
  CREATE TABLE IF NOT EXISTS rss_indexnow_sent(id TEXT PRIMARY KEY, digest TEXT NOT NULL) WITHOUT ROWID;`,
  discoveryMigration
]

function migrate(db: Database) {
  // Take the writer lock before reading the version, including on concurrent first boot.
  db.transaction(() => {
    const version = schemaVersion(db)
    if (version < 0 || version > migrations.length)
      throw Error('Unsupported runtime schema ' + version + ', expected up to ' + migrations.length)
    if (version === migrations.length) return
    for (let i = version; i < migrations.length; i++) {
      db.run(migrations[i])
      if (i + 1 === 13) backfillDiscovery(db)
      db.run('PRAGMA user_version = ' + (i + 1))
    }
    if (db.query('PRAGMA foreign_key_check').get()) throw Error('Broken runtime foreign key')
    // A partial legacy database must not acquire an empty search index over existing posts.
    if (db.query('SELECT id FROM articles EXCEPT SELECT rowid FROM terms LIMIT 1').get())
      throw Error('Incomplete runtime search index')
  }).immediate()
}

export function openRuntime(root = storage) {
  mkdirSync(root, { recursive: true })
  const db = new Database(root + '/csbuddy.sqlite', { create: true })
  try {
    db.run(
      'PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=NORMAL;'
    )
    migrate(db)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}
