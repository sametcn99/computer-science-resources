import { readTool } from '../read-tool'

export function GET(request: Request) {
  return readTool('browse_collection', request)
}
