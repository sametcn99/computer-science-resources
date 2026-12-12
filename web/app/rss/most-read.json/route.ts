import { searchFeed } from '../query'
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  params.set('window', params.get('window') ?? '24h')
  params.set('mode', 'page')
  return searchFeed(params)
}
