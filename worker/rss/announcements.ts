import type { Database } from 'bun:sqlite'
import type { Post } from '../../shared/rss/posts'
import { resourceTimestamp } from '../../shared/resources'
import moves from '../../data/resource-moves.json'
import type { Site } from '../catalog'

// Run in the same transaction as the RSS publication and outbox insert.
export function resourceAnnouncements(
  db: Database,
  inventory: Site[],
  now: number,
  retention: number
) {
  const origin = new URL(Bun.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev').origin
  // The clock of the first successful import is independent of edits to resource_dates.
  const history = db
    .query<{ url: string; first_seen: number; announced_at: number | null }, []>(
      'SELECT * FROM resource_history'
    )
    .all()
  const known = new Map(history.map((row) => [row.url, row.announced_at]))
  const baseline = history.reduce((min, row) => Math.min(min, row.first_seen), Infinity)
  const moved = new Set(
    moves.filter((move) => known.has(move.previous)).map((move) => move.current)
  )
  const insert = db.query('INSERT INTO resource_history(url,first_seen,announced_at) VALUES(?,?,?)')
  const posts: Post[] = []
  for (const row of inventory) {
    let published = known.get(row.url)
    if (published === undefined) {
      const added = resourceTimestamp(row)
      published = added > baseline && added >= now - retention && !moved.has(row.url) ? added : null
      insert.run(row.url, now, published)
    }
    if (published === null || published < now - retention) continue
    posts.push({
      kind: 'resource',
      title: 'New resource · ' + row.name,
      summary: row.description,
      url: origin + '/resource/' + row.slug,
      published: new Date(published).toISOString(),
      source: {
        name: 'CSBuddy',
        url: origin + '/resources',
        topic: row.topic,
        ...(row.subtopic ? { subtopic: row.subtopic } : {})
      }
    })
  }
  return posts
}
