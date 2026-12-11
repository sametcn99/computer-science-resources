import { current } from '../../../../../../shared/rss/publication'
import { runtime } from '../../../../../../shared/runtime/database'

export function GET() {
  const db = runtime()
  if (!db) return Response.json({ version: 'empty', topics: [] })
  const data = db.transaction(() => {
    const { version } = current(db)
    const topics = db
      .query<{ name: string; count: number }, [string]>(
        'SELECT a.topic AS name, count(*) AS count FROM publications p JOIN positions i ON i.slot=p.slot JOIN articles a ON a.id=i.article WHERE p.version=? GROUP BY a.topic ORDER BY count DESC, name'
      )
      .all(version)
    return { version, topics }
  })()
  return Response.json(data)
}
