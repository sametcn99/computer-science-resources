import { catalogPage } from '../search-db/catalog'

export function GET(request: Request) {
  return catalogPage(request, false)
}
