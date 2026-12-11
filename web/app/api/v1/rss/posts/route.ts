import { readTool } from '../../read-tool'

export function GET(request: Request) {
  return readTool('search_rss_posts', request)
}
