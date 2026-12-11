import { readTool } from '../../read-tool'

export function GET(request: Request) {
  return readTool('list_rss_sources', request)
}
