import { runtime } from '../../../shared/runtime/database'
import { deadline } from '../../../shared/rss/links'
import type { Post } from '../../../shared/rss/posts'

export function article(id: string): Post | undefined {
  if (deadline(id) <= Date.now()) return
  const row = runtime()
    ?.query<{ payload: string }, [string]>(
      "SELECT payload FROM rss_events WHERE json_extract(payload,'$.articleId')=?"
    )
    .get(id)
  if (!row) return
  const post: Post = JSON.parse(row.payload)
  const target = URL.parse(post.url)
  if (
    !post.kind &&
    (!post.publisherUrl || URL.parse(post.publisherUrl)?.origin === target?.origin) &&
    post.expiresAt === deadline(id) &&
    target &&
    ['https:', 'http:'].includes(target.protocol) &&
    !target.username &&
    !target.password
  )
    return post
}
export function publisherPosts(post: Post) {
  return (
    runtime()
      ?.query<{ payload: string }, [string, string, number]>(`SELECT payload FROM rss_events
 WHERE json_extract(payload,'$.source.url')=? AND url<>? AND json_extract(payload,'$.expiresAt')>?
 ORDER BY json_extract(payload,'$.published') DESC LIMIT 5`)
      .all(post.source.url, post.url, Date.now())
      .map(({ payload }) => JSON.parse(payload) as Post) ?? []
  )
}
