import { conditional } from '../conditional'
import { readTool } from '../read-tool'

export async function GET(request: Request) {
  return conditional(request, await readTool('list_resource_categories', request))
}
