import type { Database as SQLite } from 'bun:sqlite'

export type Preview = { title: string; description?: string; site?: string } | null
export function saveRanks(db: SQLite, id: string, ranks: Record<string, number>) {
  db.transaction(() => {
    db.run('DELETE FROM tranco; DELETE FROM ranks')
    db.run('INSERT INTO tranco VALUES (?,?)', [id, Date.now()])
    for (const [host, rank] of Object.entries(ranks))
      db.query('INSERT INTO ranks VALUES(?,?)').run(host, rank)
  })()
}
