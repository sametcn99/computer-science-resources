import type { Database } from 'bun:sqlite'
import { normalize } from './search'
import { evidenceFields, facetTokens } from './discovery'

export const discoveryColumns =
  'title subject body author destination publisher subtopic tag detail category address'

// Each database owns its own postings. Keep the two search providers independent.
export function discoverySchema(parent: 'articles' | 'items') {
  return (
    'CREATE TABLE IF NOT EXISTS discovery_facets(tag TEXT NOT NULL,item INTEGER NOT NULL REFERENCES ' +
    parent +
    '(id) ON DELETE CASCADE, PRIMARY KEY(tag,item)) WITHOUT ROWID;' +
    'CREATE INDEX IF NOT EXISTS discovery_by_item ON discovery_facets(item);' +
    'CREATE TABLE IF NOT EXISTS discovery_dates(item INTEGER PRIMARY KEY REFERENCES ' +
    parent +
    '(id) ON DELETE CASCADE, stamp INTEGER NOT NULL, expires INTEGER);' +
    'CREATE INDEX IF NOT EXISTS discovery_by_time ON discovery_dates(stamp,item);' +
    // Store only postings, never another copy of descriptions or personal data.
    'CREATE VIRTUAL TABLE IF NOT EXISTS discovery_terms USING fts5(' +
    discoveryColumns.replaceAll(' ', ',') +
    ",compact,content='',contentless_delete=1,tokenize=\"unicode61 tokenchars '+#'\",prefix='2 3');" +
    'CREATE TRIGGER IF NOT EXISTS discovery_remove AFTER DELETE ON discovery_dates BEGIN DELETE FROM discovery_terms WHERE rowid=OLD.item; END;'
  )
}

export function indexDiscovery(
  db: Database,
  id: number,
  item: Parameters<typeof facetTokens>[0],
  stamp: number,
  expires?: number
) {
  const insert = db.query('INSERT OR IGNORE INTO discovery_facets(tag,item) VALUES(?,?)')
  for (const tag of facetTokens(item)) insert.run(tag, id)
  db.query('INSERT OR REPLACE INTO discovery_dates VALUES(?,?,?)').run(id, stamp, expires ?? null)
  const values = evidenceFields(item).map(normalize)
  db.query(
    'INSERT OR REPLACE INTO discovery_terms(rowid,' +
      discoveryColumns.replaceAll(' ', ',') +
      ',compact) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)'
  ).run(id, ...values, item.article ? '' : values[0].replaceAll(' ', ''))
}
