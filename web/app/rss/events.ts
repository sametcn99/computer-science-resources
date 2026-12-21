import { send } from '../metrics/client'
import type { Post } from '../../../shared/rss/posts'

export const browserEvents = ['reader', 'most_read', 'homepage', 'view', 'share', 'save'] as const
export type BrowserEvent = (typeof browserEvents)[number]

export function report(post: Post, via: BrowserEvent) {
  if (!post.articleId || post.kind || (post.expiresAt ?? 0) <= Date.now()) return
  const url = '/api/rss/events?' + new URLSearchParams({ id: post.articleId, via })
  send(via, {}, url)
}
