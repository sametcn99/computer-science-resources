import { existsSync } from 'node:fs'
import type { Database } from 'bun:sqlite'

export const storage = process.env.CSBUDDY_STORAGE ?? '.storage'
export const runtimePath = storage + '/csbuddy.sqlite'
let reader: Database | undefined

export function schemaVersion(db: Database) {
  return db.query<{ user_version: number }, []>('PRAGMA user_version').get()!.user_version
}

export function runtime() {
  if (reader) return reader
  if (!existsSync(/* turbopackIgnore: true */ runtimePath)) return
  const { Database } = process.getBuiltinModule('bun:sqlite') as typeof import('bun:sqlite')
  const db = new Database(runtimePath, { readonly: true })
  try {
    db.run('PRAGMA query_only=ON; PRAGMA busy_timeout=3000')
    // The worker owns the WAL side files, including after a cold start.
    db.query('SELECT 1 FROM publications LIMIT 1').get()
    reader = db
    return db
  } catch (error) {
    db.close()
    if (/readonly|unable to open|no such table/i.test(String(error))) return
    throw error
  }
}
