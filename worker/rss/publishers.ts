import type { Source } from '../../shared/rss/posts'
import { rules } from './rules'

export function publicationFor(source: Source) {
  return rules.publishers.get(new URL(source.url).hostname)
}

// Attribute the feed using the source host. Outbound links may point anywhere.
export function credit(
  source: Source,
  publisher: ReturnType<typeof publicationFor>,
  article: URL
): Source {
  if (!publisher || article.href === source.url) return source
  if (publisher.keepSourcePath && article.href.startsWith(source.url)) return source
  if (publisher.keepPaths?.some((path) => article.pathname.startsWith(path))) return source
  if (publisher.onlyPaths && !publisher.onlyPaths.some((path) => article.pathname.startsWith(path)))
    return source
  const { name, url, topic } = publisher
  return {
    name,
    url,
    topic,
    ...(topic === source.topic && source.subtopic ? { subtopic: source.subtopic } : {})
  }
}
