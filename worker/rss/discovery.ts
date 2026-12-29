import type { Database } from 'bun:sqlite'
import { postEvidence } from '../../shared/discovery'
import { discoverySchema, indexDiscovery } from '../../shared/discovery-index'
import { lifetime } from '../../shared/rss/links'
import { storyMembership } from '../../shared/rss/stories'
import type { Post } from '../../shared/rss/posts'

export const discoveryMigration =
  discoverySchema('articles') +
  'CREATE TABLE IF NOT EXISTS rss_story_members(slot INTEGER,position INTEGER,story INTEGER NOT NULL,reason TEXT NOT NULL, PRIMARY KEY(slot,position), FOREIGN KEY(slot,position) REFERENCES positions(slot,id) ON DELETE CASCADE) WITHOUT ROWID;'

export function indexArticle(db: Database, id: number, post: Post) {
  if (post.kind || !post.published) return
  const stamp = Date.parse(post.published)
  if (!Number.isFinite(stamp)) return
  indexDiscovery(
    db,
    id,
    postEvidence(post),
    stamp,
    Math.min(post.expiresAt ?? Infinity, stamp + lifetime)
  )
}
export function indexStories(db: Database, slot: number, posts: Post[]) {
  const add = db.query('INSERT OR REPLACE INTO rss_story_members VALUES(?,?,?,?)')
  for (const { position, group, reason } of storyMembership(posts))
    add.run(slot, position, group, reason)
}

// Migrate both live generations atomically. A worker can reuse a publication and
// its unchanged article rows for many cycles before the next rebuild.
export function backfillDiscovery(db: Database) {
  for (const { id, payload } of db
    .query<{ id: number; payload: string }, []>('SELECT id,payload FROM articles')
    .iterate()) {
    indexArticle(db, id, JSON.parse(payload))
  }
  for (const { slot } of db.query<{ slot: number }, []>('SELECT slot FROM publications').all()) {
    const posts = db
      .query<{ payload: string }, [number]>(
        'SELECT payload FROM positions p JOIN articles a ON a.id=p.article WHERE p.slot=? ORDER BY p.id'
      )
      .all(slot)
    indexStories(
      db,
      slot,
      posts.map((row) => JSON.parse(row.payload))
    )
  }
}
