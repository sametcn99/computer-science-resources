import snapshot from '../../data/rss/posts.json'
import feeds from '../../data/rss/feeds.json'
import { categories } from '../catalog'

export type Source = { name: string; url: string; icon?: string; topic: string }
export type Post = {
  title: string
  url: string
  published: string | null
  summary: string
  source: Source
}
export type ReaderFeed = {
  sources: Source[]
  posts: [source: number, title: string, url: string, published: string | null, summary: string][]
}
const links: Record<string, string | null> = feeds
const articles = categories.find((c) => c.id === 'articles-research')!
const sources = new Map<string, Source>()
for (const { name, url, icon, topic } of articles.rows) {
  const feed = links[url]
  if (feed && !sources.has(feed)) sources.set(feed, { name, url, icon, topic })
}
const unique = new Map<string, Post>()
for (const [feed, items] of Object.entries(snapshot.posts)) {
  const source = sources.get(feed)
  if (!source) continue
  for (const item of items) {
    if (!unique.has(item.url)) unique.set(item.url, { ...item, source })
  }
}
export const posts = [...unique.values()].sort((a, b) =>
  (b.published ?? '').localeCompare(a.published ?? '')
)
export const updated = snapshot.updated
export const topics = articles.topics.map((t) => t.name)
