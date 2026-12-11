import { maxQuery, searchDescription, serverInfo } from '../agent-content'
import { origin, siteName } from '../shared'
export const dynamic = 'force-static'
export function GET() {
  return Response.json(
    {
      openapi: '3.1.0',
      info: { title: siteName + ' Search', version: serverInfo.version },
      servers: [{ url: origin }],
      paths: {
        '/.well-known/search': {
          get: {
            operationId: 'searchResources',
            summary: searchDescription,
            parameters: [
              {
                name: 'q',
                in: 'query',
                required: true,
                schema: { type: 'string', minLength: 1, maxLength: maxQuery }
              }
            ],
            responses: {
              200: {
                description: 'Matching resources',
                content: { 'text/markdown': { schema: { type: 'string' } } }
              },
              400: { description: 'Missing or invalid query' }
            }
          }
        }
      }
    },
    { headers: { 'Access-Control-Allow-Origin': '*' } }
  )
}
