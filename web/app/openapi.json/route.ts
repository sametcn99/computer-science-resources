import { origin, siteName } from '../shared'
import { agentPaths } from './agents'
import { dataPaths } from './feeds'
import { connectionPaths, connectionSchemas } from './connections'
import { schemas } from './models'
import { resourceOperations } from './operations'

export const dynamic = 'force-static'
export function GET() {
  return Response.json(
    {
      openapi: '3.1.0',
      info: {
        title: siteName + ' Public API',
        version: '1.0.0',
        description:
          'Browse the public computer science catalog, follow RSS publishers and build clients for CSBuddy. Start with the category directory, search its collection paths, then use a returned slug for full details and related resources. RSS pagination returns a version and a next cursor. RSS Connections supports account-free webhook delivery and private feeds when enabled. Bookmarks, read history and custom views are stored in each browser.'
      },
      externalDocs: { description: 'CSBuddy agent guide', url: origin + '/agents' },
      servers: [{ url: origin }],
      security: [],
      tags: [
        {
          name: 'Catalog',
          description: 'Resource search, pricing, topic membership and recommendations.'
        },
        {
          name: 'RSS reader',
          description: 'Publishers, topic counts, saved-view presets and versioned article feeds.'
        },
        {
          name: 'RSS Connections',
          description:
            'Optional account-free webhooks and private feeds. Send X-CSBuddy: connections and JSON to management routes. Use the connection token as a Bearer key only for that connection. Send {} for actions without fields. Use disposable credentials in interactive clients.'
        },
        {
          name: 'Archive views',
          description:
            'Advanced ranking, grouped pagination and row selection used by the web interface.'
        },
        { name: 'Project', description: 'Public sponsors, site icons and operational status.' },
        {
          name: 'Discovery and exports',
          description:
            'Downloadable catalog text, Markdown and machine-readable discovery documents.'
        },
        { name: 'Agent protocols', description: 'Browser tools, MCP and A2A.' }
      ],
      paths: { ...resourceOperations(), ...dataPaths, ...connectionPaths, ...agentPaths },
      components: {
        schemas: { ...schemas, ...connectionSchemas },
        securitySchemes: {
          ConnectionKey: {
            type: 'http',
            scheme: 'bearer',
            description:
              'Private management token issued at creation, rotation or recovery. Enter the token without the Bearer prefix.'
          }
        }
      }
    },
    { headers: { 'Access-Control-Allow-Origin': '*' } }
  )
}
