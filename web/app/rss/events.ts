import { opened } from '../start/activity'
import { send, optedOut } from '../metrics/client'
import { openKey } from './open-keys'
import { openWindow } from './open-window'
import type { Post } from '../../../shared/rss/posts'

export const browserEvents = [
  'reader',
  'most_read',
  'homepage',
  'view',
  'publisher',
  'share',
  'save'
] as const
export type BrowserEvent = (typeof browserEvents)[number]
export const activityEvent = 'csbuddy:article-opens'
export type OpenTotal = { article: string; opens: number }

export async function reportArticle(
  article: string,
  via: BrowserEvent,
  fields: Record<string, string> = {}
) {
  if (optedOut()) return
  const url = '/api/rss/events?' + new URLSearchParams({ id: article, via })
  if (via === 'share' || via === 'save') {
    send(via, fields, { url })
    return
  }
  const key = await openKey(article)
  send(via, fields, {
    url,
    key,
    received(headers) {
      if (optedOut()) return
      const remaining = Number(headers.get('x-open-remaining'))
      if (key && remaining > 0 && remaining <= openWindow)
        void openKey(article, { key, until: Date.now() + remaining })
      const value = headers.get('x-article-opens')
      if (value !== null && /^\d+$/.test(value))
        window.dispatchEvent(
          new CustomEvent<OpenTotal>(activityEvent, { detail: { article, opens: Number(value) } })
        )
    }
  })
}

export function report(post: Post, via: BrowserEvent) {
  if (via === 'publisher' || via === 'reader' || via === 'most_read' || via === 'homepage')
    opened(post.title, post.publisherUrl ?? post.url, post.source.name)
  if (!post.articleId || post.kind || (post.expiresAt ?? 0) <= Date.now()) return
  void reportArticle(post.articleId, via)
}
