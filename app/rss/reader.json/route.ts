import { posts, type ReaderFeed, type Source } from '../posts'

export const dynamic = 'force-static'
export function GET() {
  const sources: Source[] = []
  const sourceIds = new Map<Source, number>()
  const feed: ReaderFeed = {
    sources,
    posts: posts.map(({ source, title, url, published, summary }) => {
      let id = sourceIds.get(source)
      if (id === undefined) {
        id = sources.length
        sources.push(source)
        sourceIds.set(source, id)
      }
      return [id, title, url, published, summary]
    })
  }
  return Response.json(feed, { headers: { 'X-Robots-Tag': 'noindex' } })
}
