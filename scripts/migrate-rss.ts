import { Database } from 'bun:sqlite'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'

// The old worker must be stopped before the legacy volume is mounted read-only.
// Replay any pending WAL records in a private copy, never on the original volume.
export function migrateRSS(legacy: string, root: string) {
  const source = legacy + '/rss.sqlite'
  const destination = root + '/rss.sqlite'
  if (existsSync(destination) || !existsSync(source)) return
  mkdirSync(root, { recursive: true })
  const dir = mkdtempSync(root + '/.migration-')
  const path = dir + '/rss.sqlite'
  try {
    copyFileSync(source, path)
    if (existsSync(source + '-wal')) copyFileSync(source + '-wal', path + '-wal')
    const db = new Database(path, { readwrite: true })
    try {
      db.run('PRAGMA journal_mode=DELETE')
      if (
        db.query<{ integrity_check: string }, []>('PRAGMA integrity_check').get()
          ?.integrity_check !== 'ok' ||
        db.query('PRAGMA foreign_key_check').get()
      )
        throw Error('Invalid RSS database')
      console.log(
        'Verified RSS migration',
        db
          .query(
            'SELECT (SELECT count(*) FROM sources) AS sources,count(*) AS feeds,sum(json_array_length(posts)) AS posts FROM feeds'
          )
          .get()
      )
    } finally {
      db.close()
    }
    renameSync(path, destination)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
