import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Database as SQLite } from 'bun:sqlite'

export type Preview = { title: string; description?: string; site?: string } | null
export const metadataPath = Bun.env.CSBUDDY_METADATA_DB ?? '.cache/metadata.sqlite'

export function openMetadata(path = metadataPath) {
  const { Database } = process.getBuiltinModule('bun:sqlite') as typeof import('bun:sqlite')
  mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path, { create: true })
  db.run(`PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS previews(url TEXT PRIMARY KEY, preview TEXT, checked INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY, webp BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS icons(host TEXT PRIMARY KEY,id TEXT NOT NULL REFERENCES images(id));
    CREATE TABLE IF NOT EXISTS ranks(host TEXT PRIMARY KEY,rank INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tranco(id TEXT PRIMARY KEY,checked INTEGER NOT NULL);`)
  return db
}

export function readMetadata(path = metadataPath) {
  const pages: Record<string, Preview> = {}
  const icons: Record<string, string> = Object.create(null)
  const ranks: Record<string, number> = Object.create(null)
  // Runtime snapshots live on a mounted volume outside the build context.
  if (existsSync(/* turbopackIgnore: true */ path)) {
    const { Database } = process.getBuiltinModule('bun:sqlite') as typeof import('bun:sqlite')
    const db = new Database(path, { readonly: true })
    try {
      for (const { url, preview } of db
        .query<{ url: string; preview: string }, []>(
          'SELECT url,preview FROM previews WHERE preview IS NOT NULL'
        )
        .all())
        pages[url] = JSON.parse(preview)
      for (const { host, id } of db
        .query<{ host: string; id: string }, []>('SELECT host,id FROM icons')
        .all())
        icons[host] = id
      for (const { host, rank } of db
        .query<{ host: string; rank: number }, []>('SELECT host,rank FROM ranks')
        .all())
        ranks[host] = rank
    } finally {
      db.close()
    }
  }
  return { pages, icons, ranks }
}

export function saveRanks(db: SQLite, id: string, ranks: Record<string, number>) {
  db.transaction(() => {
    db.run('DELETE FROM tranco; DELETE FROM ranks')
    db.run('INSERT INTO tranco VALUES (?,?)', [id, Date.now()])
    for (const [host, rank] of Object.entries(ranks))
      db.query('INSERT INTO ranks VALUES(?,?)').run(host, rank)
  })()
}
