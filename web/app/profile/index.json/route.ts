import { runtime } from '../../../../shared/runtime/database'
import { current } from '../../../../shared/rss/publication'
import { resourceFeeds } from '../../rss/resource-feeds'
import { searchFeed } from '../../rss/query'
import { all } from '../../catalog'
import type { Writer } from '../model'

export async function GET() {
  const { version } = current()
  const result = searchFeed(new URLSearchParams({ mode: 'sources', version }))
  if (!result.ok) return result
  const { sources }: { sources: [string, string][] } = await result.json()
  const feeds = resourceFeeds()
  const writers = new Map<string, Writer>()
  for (const r of all)
    if (feeds.has(r.url))
      writers.set(r.url, {
        name: r.name,
        url: r.url,
        topic: r.subtopic ?? r.topic,
        ...feeds.get(r.url)
      })
  for (const [url, name] of sources)
    if (!writers.has(url)) writers.set(url, { url, name, topic: 'RSS', ...feeds.get(url) })
  const latest = runtime()?.query<{ source: string; published: string | null }, [string]>(`
    SELECT a.source, max(json_extract(a.payload,'$.published')) AS published
    FROM publications p JOIN positions i ON i.slot=p.slot JOIN articles a ON a.id=i.article
    WHERE p.version=? AND json_extract(a.payload,'$.kind') IS NULL GROUP BY a.source`)
  if (latest)
    for (const { source, published } of latest.iterate(version)) {
      const writer = writers.get(source)
      if (writer && published) writer.latest = published
    }
  return Response.json([...writers.values()], {
    headers: { 'Cache-Control': 'private, max-age=60', 'X-Robots-Tag': 'noindex' }
  })
}
