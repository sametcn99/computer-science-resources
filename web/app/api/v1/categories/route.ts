import { readTool } from '../read-tool'

export function GET(request: Request) {
  return readTool('list_resource_categories', request)
}
