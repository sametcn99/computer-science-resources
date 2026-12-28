import { rules } from './rules'
import type { CatalogSource } from '../catalog'
import type { Post, Source } from '../../shared/rss/posts'
import { credit, publicationFor } from './publishers'
import {
  articleKey,
  cleanSummary,
  differentLanguage,
  eligible,
  matchesSource,
  revisionTarget
} from './quality'

function isAggregator(source: Source) {
  return (
    rules.sources.aggregatorTopics.includes(source.topic) || rules.pins.get(source.url)?.aggregator
  )
}

export function collectPosts(
  articleRows: CatalogSource[],
  links: Record<string, string | null>,
  entries: Record<string, Omit<Post, 'source'>[]>,
  announcements: Post[] = []
) {
  const sources = new Map<string, Source>()
  for (const { name, url, topic, subtopic, feedUrl } of articleRows) {
    const feed = links[url]
    if (feed && (!sources.has(feed) || feedUrl === feed))
      sources.set(feed, { name, url, topic, ...(subtopic ? { subtopic } : {}) })
  }
  const unique = new Map<string, Post>()
  for (const [feed, items] of Object.entries(entries)) {
    const source = sources.get(feed)
    if (!source || !items.length) continue
    const publisher = publicationFor(source)
    const page = new URL(source.url)
    for (const item of items) {
      const article = new URL(item.url)
      if (!eligible(article, item.title) || differentLanguage(page.hostname, item)) continue
      if (!matchesSource(source, page, article, item)) continue
      const task = revisionTarget(article)
      const key = articleKey(article)
      const previous = unique.get(key)
      if (previous) {
        const preferred = rules.identities.get(article.hostname)?.preferredHost
        const direct = isAggregator(previous.source) && !isAggregator(source)
        const canonical =
          preferred === article.hostname && new URL(previous.url).hostname !== preferred
        const newer = task && (item.published ?? '') > (previous.published ?? '')
        if (!direct && !canonical && !newer) continue
      }
      const post = { ...item, source: credit(source, publisher, article) }
      if (task) {
        post.url = task
        delete post.publisherUrl
      }
      cleanSummary(post, page.hostname)
      unique.set(key, post)
    }
  }
  for (const post of announcements) unique.set(post.url, post)
  return [...unique.values()].sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))
}
