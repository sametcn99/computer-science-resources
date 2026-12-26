import { runtime, schemaVersion } from '../shared/runtime/database'
import { changes } from '../worker/rss/indexnow'

const db = runtime()
if (!db || schemaVersion(db) < 12)
  throw Error('Use an initialized RSS worker store (schema 12 or later).')
const now = Date.now()
const report = db.transaction(() => {
  const reasons = db
    .query(`SELECT CASE WHEN s.reason='eligible' AND v.id IS NULL THEN 'duplicate'
    ELSE s.reason END decision, count(*) pages
    FROM rss_search s LEFT JOIN rss_search_visible v ON s.sequence=v.sequence
    WHERE s.expires>? GROUP BY decision ORDER BY pages DESC`)
    .all(now)
  const topics = db
    .query(`SELECT j.value concept, count(*) pages
    FROM rss_search_visible s,json_each(s.guide,'$.concepts') j
    WHERE s.expires>? GROUP BY j.value ORDER BY pages DESC,concept LIMIT 20`)
    .all(now)
  const totals = db
    .query(`SELECT count(*) eligible,
    count(CASE WHEN expires<=? THEN 1 END) expiringWithinDay,
    round(avg(json_array_length(guide,'$.resources')),2) averageMatches
    FROM rss_search_visible WHERE expires>?`)
    .get(now + 86400000, now)
  const batch = changes(db, now)
  return {
    generatedAt: new Date(now).toISOString(),
    totals,
    reasons,
    topics,
    nextIndexNowBatch: {
      upserts: batch.filter((row) => row.digest).length,
      removals: batch.filter((row) => !row.digest).length
    }
  }
})()
console.log(JSON.stringify(report, null, 2))
