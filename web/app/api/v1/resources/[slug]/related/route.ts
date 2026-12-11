import { readTool } from '../../../read-tool'

export async function GET(
  request: Request,
  context: RouteContext<'/api/v1/resources/[slug]/related'>
) {
  return readTool('find_related_resources', request, await context.params)
}
