import { analyticsPaths } from './analytics'
import { origin, siteName } from '../shared'
import { agentPaths } from './agents'
import { discoveryPaths } from './discovery'
import { dataPaths } from './feeds'
import { connectionPaths, connectionSchemas } from './connections'
import { schemas } from './models'
import { operation, parameter, empty, resourceOperations } from './operations'

const vaultId = parameter(
  'id',
  { type: 'string', pattern: '^[a-f0-9]{64}$' },
  'Vault public key',
  undefined,
  true,
  'path'
)
function vault(name: string, title: string, read = false) {
  const op = operation(
    'Private sync',
    name,
    title,
    {},
    [
      vaultId,
      ...['X-Nonce', 'X-Device', 'X-Cert', 'X-Signature', 'If-Match'].map((h) =>
        parameter(
          h,
          { type: 'string' },
          'Signed request, see shared/vault-protocol.ts',
          undefined,
          true,
          'header'
        )
      )
    ],
    {
      description:
        'Use the Private client. Never send recovery keys, destinations or plaintext settings.'
    }
  )
  return {
    ...op,
    responses: {
      ...(read ? op.responses : { 204: empty('Accepted') }),
      403: empty('Invalid proof'),
      409: empty('Revision or lease conflict')
    }
  }
}
const syncPaths = {
  '/api/v1/rss/events': {
    get: operation(
      'RSS reader',
      'rssEvents',
      'Read the public publication cursor and up to 100 later events',
      {},
      [parameter('after', { type: 'integer', minimum: 0 }, 'Last applied sequence')]
    )
  },
  '/api/v2/vaults/{id}/challenge': {
    post: operation('Private sync', 'syncChallenge', 'Request a single-use nonce', {}, [vaultId])
  },
  '/api/v2/vaults/{id}/lease': { post: vault('syncLease', 'Acquire or renew a delivery lease') },
  '/api/v2/vaults/{id}': {
    get: vault('readVault', 'Read an encrypted snapshot', true),
    put: {
      ...vault('writeVault', 'Commit a signed encrypted snapshot'),
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object' } } }
      }
    },
    delete: vault('eraseVault', 'Delete the current snapshot')
  }
}
export const dynamic = 'force-static'
export function GET() {
  return Response.json(
    {
      openapi: '3.1.0',
      info: {
        title: siteName + ' Public API',
        version: '1.0.0',
        description:
          'Third-party titles, excerpts and metadata remain subject to their owners’ rights. API access grants no additional reuse license. Keep attribution and original links. Publisher summaries may be empty. See [Copyright](/copyright) and [Terms](/terms).\n\nBrowse the public computer science catalog, follow RSS publishers and build clients for CSBuddy. Start with the category directory, search its collection paths, then use a returned slug for full details and related resources. RSS pagination returns a version and a next cursor. RSS Connections supports account-free webhook delivery and private feeds when enabled. Bookmarks, read history and custom views are stored in each browser.'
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
        {
          name: 'Project',
          description:
            'Public sponsors, site icons, native analytics, crawler identity and operational status.'
        },
        {
          name: 'Discovery and exports',
          description:
            'Downloadable catalog text, Markdown and machine-readable discovery documents.'
        },
        { name: 'Private sync', description: 'Signed requests from user-controlled devices.' },
        { name: 'Agent protocols', description: 'Browser tools, MCP and A2A.' }
      ],
      paths: {
        ...resourceOperations(),
        ...dataPaths,
        ...discoveryPaths,
        ...analyticsPaths,
        ...connectionPaths,
        ...syncPaths,
        ...agentPaths
      },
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
