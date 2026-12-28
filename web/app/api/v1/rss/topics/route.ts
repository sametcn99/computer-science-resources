import { searchFeed } from '../../../../rss/query'
import { conditional } from '../../conditional'

export async function GET(request: Request) {
  const { version, topics, platforms } = await searchFeed(
    new URLSearchParams({ mode: 'facets' })
  ).json()
  return conditional(request, Response.json({ version, topics, platforms }))
}
