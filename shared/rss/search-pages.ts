import type { Database } from 'bun:sqlite'
import { schemaVersion } from '../runtime/database'
import type { Entry } from '../resources'
import { deadline } from './links'

export type StudyGuide = { concepts: string[]; resources: string[] }

// A rolling deployment can briefly serve the previous worker database.
export function searchGuide(db: Database | undefined, id: string, now = Date.now()) {
  if (!db || deadline(id) <= now || schemaVersion(db) < 12) return
  const row = db
    .query<{ guide: string }, [string, number]>(
      'SELECT guide FROM rss_search_visible WHERE id=? AND expires>?'
    )
    .get(id, now)
  if (row) return JSON.parse(row.guide) as StudyGuide
}

export function indexNowKey(value = process.env.RSS_INDEXNOW_KEY) {
  return value && /^[a-zA-Z0-9-]{8,128}$/.test(value) ? value : undefined
}

export function isPractice(row: Pick<Entry, 'exercise'> & { category?: string }) {
  return Boolean(
    row.exercise || ['interactive', 'practice-projects', 'games'].includes(row.category ?? '')
  )
}
