import { rules } from './rules'
import type { Database } from 'bun:sqlite'
import type { Post } from '../../shared/rss/posts'
import { lifetime } from '../../shared/rss/links'

// Reuse the delivery event as the temporary permalink, even after a feed rolls over.
// Never replace its sequence or move the original publication date on refresh.
export function identify(db: Database, posts: Post[], now: number, backfill = false) {
  const previous = db.query<{ payload: string }, [string]>(
    'SELECT payload FROM rss_events WHERE url=?'
  )
  const update = db.query('UPDATE rss_events SET payload=? WHERE url=?')
  const apply = (post: Post, old?: string) => {
    if (post.kind === 'resource') return
    const expiry = Date.parse(post.published ?? '') + lifetime
    if (!Number.isFinite(expiry) || expiry <= now) return
    post.expiresAt = expiry
    post.articleId =
      expiry.toString(36) +
      '-' +
      Bun.SHA256.hash(post.url + '\n' + post.published, 'hex').slice(0, 32)
    if (old) {
      // A revision URL may have been folded into its canonical page. Links already
      // delivered for that event remain valid until the original deadline.
      if (rules.revisions.has(URL.parse(post.url)?.hostname ?? '')) {
        const prior: Post = JSON.parse(old)
        if (prior.articleId && prior.expiresAt === expiry) post.articleId = prior.articleId
      }
      const data = JSON.stringify(post)
      if (data !== old) update.run(data, post.url)
    }
  }
  if (backfill)
    for (const { payload } of db
      .query<{ payload: string }, []>(
        "SELECT payload FROM rss_events WHERE json_extract(payload,'$.articleId') IS NULL"
      )
      .all())
      apply(JSON.parse(payload), payload)
  for (const post of posts) apply(post, previous.get(post.url)?.payload)
}
