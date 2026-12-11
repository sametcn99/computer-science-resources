import type { CatalogSource } from '../catalog'
import type { Post, Source } from '../../shared/rss/posts'

export function collectPosts(
  articleRows: CatalogSource[],
  links: Record<string, string | null>,
  entries: Record<string, Omit<Post, 'source'>[]>
) {
  const sources = new Map<string, Source>()
  for (const { name, url, topic, feedUrl } of articleRows) {
    const feed = links[url]
    if (feed && (!sources.has(feed) || feedUrl === feed)) sources.set(feed, { name, url, topic })
  }
  const unique = new Map<string, Post>()
  for (const [feed, items] of Object.entries(entries)) {
    const source = sources.get(feed)
    if (!source) continue
    for (const item of items) {
      // An aggregator can share a publisher's permalink before its own feed refreshes.
      const key = /[?#]/.test(item.url) ? item.url : item.url.replace(/\/$/, '')
      const previous = unique.get(key)
      if (!previous || (previous.source.topic === 'Hacker News' && source.topic !== 'Hacker News'))
        unique.set(key, { ...item, source })
    }
  }
  return [...unique.values()].sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))
}
