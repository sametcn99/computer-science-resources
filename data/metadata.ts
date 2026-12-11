import type { Database as SQLite } from 'bun:sqlite'

export type Preview = { title: string; description?: string; site?: string } | null
export const metadataSchema = `    CREATE TABLE IF NOT EXISTS previews(url TEXT PRIMARY KEY, preview TEXT, checked INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY, webp BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS icons(host TEXT PRIMARY KEY,id TEXT NOT NULL REFERENCES images(id));
    CREATE TABLE IF NOT EXISTS ranks(host TEXT PRIMARY KEY,rank INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tranco(id TEXT PRIMARY KEY,checked INTEGER NOT NULL);`
export function saveRanks(db: SQLite, id: string, ranks: Record<string, number>) {
  db.transaction(() => {
    db.run('DELETE FROM tranco; DELETE FROM ranks')
    db.run('INSERT INTO tranco VALUES (?,?)', [id, Date.now()])
    for (const [host, rank] of Object.entries(ranks))
      db.query('INSERT INTO ranks VALUES(?,?)').run(host, rank)
  })()
}
