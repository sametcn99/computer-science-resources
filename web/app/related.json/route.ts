import { resourcePosts } from '../rss/resource-posts'
import { resources, similarResources } from '../recommendations'
import { invalid, json } from '../search-db/common'

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const resource = resources.get(params.get('slug') ?? '')
  const page = Number(params.get('page') ?? 1)
  if (!resource) return invalid(404)
  if (!Number.isSafeInteger(page) || page < 1 || page > Math.ceil(resources.size / 6))
    return invalid()
  const matches = similarResources(resource, 6 * page + 1)
  const rows = matches.slice((page - 1) * 6, page * 6)
  const posts = resourcePosts(resource.row.url, rows).similar
  return json({ rows, more: matches.length > 6 * page, posts })
}
