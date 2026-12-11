import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'
import { maxQuery, search, searchDescription, serverInfo } from '../agent-content'
import { origin } from '../shared'

export async function POST(request: Request) {
  const caller = request.headers.get('origin')
  if (
    caller &&
    caller !== origin &&
    !(process.env.NODE_ENV === 'development' && caller === new URL(request.url).origin)
  )
    return new Response('Forbidden', { status: 403 })
  const server = new McpServer(serverInfo)
  server.registerTool(
    'search_resources',
    {
      description: searchDescription,
      inputSchema: { q: z.string().trim().min(1).max(maxQuery) },
      annotations: { readOnlyHint: true, openWorldHint: false }
    },
    async ({ q }) => ({ content: [{ type: 'text', text: await search(q) }] })
  )
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 65536
  })
  await server.connect(transport)
  try {
    return await transport.handleRequest(request)
  } finally {
    await server.close()
  }
}
