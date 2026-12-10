export type Source = { name: string; url: string; icon?: string; topic: string }
export type Post = {
  title: string
  url: string
  published: string | null
  summary: string
  source: Source
}
export function collectPosts(
  articleRows: Source[],
  links: Record<string, string | null>,
  entries: Record<string, Omit<Post, 'source'>[]>
) {
  const sources = new Map<string, Source>()
  for (const { name, url, icon, topic } of articleRows) {
    const feed = links[url]
    if (feed && !sources.has(feed)) sources.set(feed, { name, url, icon, topic })
  }
  const unique = new Map<string, Post>()
  for (const [feed, items] of Object.entries(entries)) {
    const source = sources.get(feed)
    if (!source) continue
    for (const item of items) {
      if (!unique.has(item.url)) unique.set(item.url, { ...item, source })
    }
  }
  return [...unique.values()].sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))
}
