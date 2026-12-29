import type { Database } from 'bun:sqlite'
import type { Post } from '../../shared/rss/posts'
import { indexArticle, indexStories } from './discovery'
import { normalize } from '../../shared/search'

// Keep two cursor generations but index each unchanged article only once.
export function buildFeed(db: Database, posts: Post[], slot: number) {
  const oldest = posts.toSorted((a, b) =>
    (a.published ?? '9999').localeCompare(b.published ?? '9999')
  )
  const order = new Map(oldest.map((post, index) => [post, index + 1]))
  const known = new Map(
    db
      .query<{ id: number; payload: string }, []>('SELECT id,payload FROM articles')
      .all()
      .map((r) => [r.payload, r.id])
  )
  for (const [index, post] of posts.entries()) {
    const payload = JSON.stringify(post)
    let id = known.get(payload)
    if (!id) {
      const { source, title, summary, url } = post
      id = Number(
        db
          .query('INSERT INTO articles(url,source,name,topic,payload) VALUES(?,?,?,?,?)')
          .run(url, source.url, source.name, source.topic, payload).lastInsertRowid
      )
      indexArticle(db, id, post)
      db.query('INSERT INTO terms(rowid,title,subject,body,compact) VALUES(?,?,?,?,?)').run(
        id,
        normalize(title),
        normalize(source.name + ' ' + source.topic),
        normalize(summary),
        ''
      )
    }
    db.query('INSERT INTO positions VALUES(?,?,?,?)').run(slot, index + 1, order.get(post)!, id)
  }
  indexStories(db, slot, posts)
}

export function removeUnpublishedArticles(db: Database) {
  for (const { id } of db
    .query<{ id: number }, []>(
      'SELECT id FROM articles WHERE NOT EXISTS(SELECT 1 FROM positions WHERE article=articles.id)'
    )
    .all()) {
    db.query('DELETE FROM terms WHERE rowid=?').run(id)
    db.query('DELETE FROM articles WHERE id=?').run(id)
  }
}
