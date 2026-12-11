import { readTool } from '../../read-tool'
import { conditional } from '../../conditional'

export async function GET(request: Request) {
  return conditional(request, await readTool('get_rss_facets', request))
}
