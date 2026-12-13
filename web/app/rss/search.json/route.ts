import { searchFeed } from '../query'

export function GET(request: Request) {
  // The page needs display excerpts for pagination. This is public display
  // data, not an authenticated endpoint or a separate grant of reuse rights.
  const response = searchFeed(
    new URL(request.url).searchParams,
    undefined,
    request.headers.get('X-CSBuddy-Reader') === '1'
  )
  response.headers.append('Vary', 'X-CSBuddy-Reader')
  return response
}
