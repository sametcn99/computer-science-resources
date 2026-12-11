import { searchFeed } from '../query'

export function GET(request: Request) {
  return searchFeed(new URL(request.url).searchParams)
}
