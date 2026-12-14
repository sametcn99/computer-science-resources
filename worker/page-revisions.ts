import type { Database } from 'bun:sqlite'
import { revisions } from '../shared/page-revisions'

export async function catalogRevisions(): Promise<Map<string, string>> {
  const { all, pages, summaries, searchTitles, detailMetadata } = await import('../shared/catalog')
  return revisions(all, pages, summaries, searchTitles, detailMetadata)
}

// Unknown baseline dates stay null. Only an observed change warrants a new date.
export function syncRevisions(
  db: Database,
  hashes: Map<string, string>,
  now = Date.now(),
  baseline = new Map<string, number>()
) {
  if (!hashes.size) throw Error('Empty revision inventory')
  db.transaction(() => {
    const previous = new Map(
      db.query('SELECT path,content_hash FROM page_revisions').values() as [string, string][]
    )
    const date = previous.size ? now : null
    const save = db.query('INSERT OR REPLACE INTO page_revisions VALUES(?,?,?)')
    for (const [path, hash] of hashes) {
      if (previous.get(path) !== hash) save.run(path, hash, date ?? baseline.get(path) ?? null)
      previous.delete(path)
    }
    const remove = db.query('DELETE FROM page_revisions WHERE path=?')
    for (const path of previous.keys()) remove.run(path)
  }).immediate()
}
