import { readTool } from '../../read-tool'

export async function GET(request: Request, context: RouteContext<'/api/v1/resources/[slug]'>) {
  return readTool('get_resource_details', request, await context.params)
}
