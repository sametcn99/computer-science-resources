import { maxQuery, searchDescription, serverInfo } from '../agent-content'
import { origin, siteName } from '../shared'
export const dynamic = 'force-static'
export function GET() {
  return Response.json(
    {
      openapi: '3.1.0',
      info: {
        title: siteName + ' Search',
        version: serverInfo.version,
        description:
          'Search public courses, labs and practice resources by keyword. Results include the original URL and a link to the catalog entry.'
      },
      externalDocs: { description: 'Interactive API reference', url: origin + '/api-reference' },
      servers: [{ url: origin }],
      paths: {
        '/.well-known/search': {
          get: {
            operationId: 'searchResources',
            summary: 'Search the resource catalog',
            description:
              searchDescription +
              ' Returns up to 20 matches. A valid query with no matches returns an empty search report.',
            parameters: [
              {
                name: 'q',
                in: 'query',
                required: true,
                description: 'A keyword, topic or platform name.',
                example: 'SQL',
                schema: { type: 'string', minLength: 1, maxLength: maxQuery }
              }
            ],
            responses: {
              200: {
                description: 'Matching resources',
                content: { 'text/markdown': { schema: { type: 'string' } } }
              },
              400: {
                description: 'Missing, blank or overlong query',
                content: {
                  'text/plain': {
                    schema: { type: 'string' },
                    example: 'Provide q with 1–' + maxQuery + ' characters.'
                  }
                }
              }
            }
          }
        }
      }
    },
    { headers: { 'Access-Control-Allow-Origin': '*' } }
  )
}
