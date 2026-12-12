import { runtime, schemaVersion } from './database'

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' })
export function pageDates(hashes: Map<string, string>, db = runtime()) {
  const dates = new Map<string, string>()
  if (!db || schemaVersion(db) < 7) return dates
  const rows = db.query<{ path: string; content_hash: string; updated_at: number }, []>(
    'SELECT * FROM page_revisions WHERE updated_at IS NOT NULL'
  )
  for (const row of rows.iterate()) {
    if (hashes.get(row.path) === row.content_hash) dates.set(row.path, day.format(row.updated_at))
  }
  return dates
}
