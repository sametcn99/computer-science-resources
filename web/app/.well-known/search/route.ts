import { limitQuery } from '../../../../shared/search'
import { search, maxQuery, markdown } from '../../agent-content'
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q')?.trim()
  if (!query || limitQuery(query) !== query)
    return new Response('Provide q with 1–' + maxQuery + ' characters.', { status: 400 })
  return markdown(await search(query), {
    'Accept-Query': 'q',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  })
}
