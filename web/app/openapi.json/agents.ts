import { maxQuery, queryHint } from '../../../shared/search'
import { array, ref, text, integer, choice } from './models'
import {
  content,
  empty,
  ifNoneMatch,
  unchanged,
  operation,
  parameter,
  readToolBody,
  readToolResult
} from './operations'

const docs = 'Discovery and exports'
const agents = 'Agent protocols'
function download(operationId: string, summary: string, media: string) {
  return {
    get: operation(
      docs,
      operationId,
      summary,
      media.includes('json') ? { type: 'object' } : text,
      [],
      { media }
    )
  }
}
function catalogExport(alias: boolean) {
  const suffix = alias ? 'Alias' : ''
  const note = alias ? ' (alias of /llms-full.txt)' : ''
  const errors = { ...unchanged, 406: empty('Neither gzip nor identity is acceptable.') }
  return {
    get: operation(
      docs,
      'exportCatalog' + suffix,
      'Export the entire catalog as linked text' + note,
      text,
      [ifNoneMatch],
      { media: 'text/plain', errors, description: 'Supports gzip and conditional requests.' }
    ),
    head: {
      tags: [docs],
      operationId: 'headCatalog' + suffix,
      summary: 'Check catalog export headers' + note,
      parameters: [ifNoneMatch],
      responses: { 200: empty('Current catalog headers.'), ...errors }
    }
  }
}
const message = {
  jsonrpc: '2.0',
  id: 1,
  method: 'SendMessage',
  params: {
    message: { role: 'ROLE_USER', messageId: 'scalar-example', parts: [{ text: 'SQL exercises' }] }
  }
}
const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'scalar-example', version: '1.0' }
  }
}
const rpcErrors = {
  403: empty('Browser origin rejected.'),
  413: empty('Request body too large.'),
  415: empty('Unsupported media type.')
}
const category = parameter('category', text, 'Category ID.', 'interactive', true, 'path')
const topic = parameter('topic', text, 'Topic ID.', 'coding-exercises', true, 'path')
const tierOrSubtopic = parameter('price', text, 'Price tier or subtopic ID.', 'free', true, 'path')
const blogPath = [
  { ...category, example: 'articles-research' },
  { ...topic, example: 'personal-blogs' }
]
const subtopic = parameter('subtopic', text, 'Subtopic ID.', 'systems', true, 'path')
const price = parameter(
  'price',
  choice('free', 'freemium', 'paid'),
  'Price tier.',
  'free',
  true,
  'path'
)
const page = parameter(
  'page',
  { ...integer, minimum: 2 },
  'Page number. Omit /page/{page} for the first page.',
  2,
  true,
  'path'
)
function archive(id: string, summary: string, parameters: ReturnType<typeof parameter>[]) {
  return {
    get: operation(docs, id, summary, text, parameters, {
      media: 'text/markdown',
      errors: { 404: empty('Unknown or empty collection or page.') }
    })
  }
}
export const agentPaths = {
  '/markdown/resources/page/{page}': archive(
    'readArchivePage',
    'Page through the Markdown archive',
    [page]
  ),
  '/markdown/resources/{category}/page/{page}': archive(
    'readCategoryPage',
    'Page through a Markdown category',
    [category, page]
  ),
  '/markdown/resources/{category}/{topic}/page/{page}': archive(
    'readTopicPage',
    'Page through a Markdown topic',
    [category, topic, page]
  ),
  '/markdown/resources/{category}/{topic}/{price}': archive(
    'readPriceTopic',
    'Read a Markdown subtopic or a topic by price',
    [category, topic, tierOrSubtopic]
  ),
  '/markdown/resources/{category}/{topic}/{price}/page/{page}': archive(
    'readPriceTopicPage',
    'Page through a Markdown subtopic or a topic by price',
    [category, topic, tierOrSubtopic, page]
  ),
  '/markdown/resources/{category}/{topic}/{subtopic}/{price}': archive(
    'readPriceSubtopic',
    'Read a Markdown subtopic by price',
    [...blogPath, subtopic, price]
  ),
  '/markdown/resources/{category}/{topic}/{subtopic}/{price}/page/{page}': archive(
    'readPriceSubtopicPage',
    'Page through a Markdown subtopic by price',
    [...blogPath, subtopic, price, page]
  ),
  '/sitemap.xml': download('getSitemap', 'List canonical site URLs', 'application/xml'),
  '/rss/sitemap.xml': {
    get: operation(
      docs,
      'getRssSitemap',
      'List indexable RSS articles or sitemap parts',
      text,
      [
        parameter(
          'page',
          { type: 'integer', minimum: 1, maximum: 99999 },
          'One-based sitemap part number.'
        )
      ],
      {
        media: 'application/xml',
        errors: { 404: empty('Unknown sitemap part.'), 503: empty('RSS search index unavailable.') }
      }
    )
  },
  '/indexnow.txt': {
    get: operation(
      docs,
      'getIndexNowVerification',
      'Read the public IndexNow verification file',
      text,
      [],
      { media: 'text/plain', errors: { 404: empty('IndexNow is not configured.') } }
    )
  },
  '/robots.txt': download('getCrawlerPolicy', 'Read crawler directives', 'text/plain'),
  '/.well-known/ai-catalog.json': download(
    'getAiCatalog',
    'Read the alternate AI catalog descriptor',
    'application/json'
  ),
  '/.well-known/poppy.json': download(
    'getOrganizationDescriptor',
    'Discover the published organization descriptor',
    'application/json'
  ),
  '/markdown/resources/{category}': {
    get: operation(
      docs,
      'readCategoryMarkdown',
      'Read a category as Markdown',
      text,
      [parameter('category', text, 'Category ID.', 'interactive', true, 'path')],
      { media: 'text/markdown', errors: { 404: empty('Unknown category.') } }
    )
  },
  '/og/{id}': {
    get: operation(
      'Project',
      'getSocialImage',
      'Render a share image',
      { type: 'string', format: 'binary' },
      [
        parameter(
          'id',
          text,
          'Filename from the og:image metadata of a public page.',
          undefined,
          true,
          'path'
        )
      ],
      { media: 'image/png', errors: { 404: empty('Unknown image identifier.') } }
    )
  },

  '/.well-known/search': {
    get: operation(
      'Catalog',
      'searchResources',
      'Search the resource catalog',
      text,
      [
        parameter(
          'q',
          { type: 'string', minLength: 1, maxLength: maxQuery },
          'A keyword, topic or platform name. ' + queryHint,
          'SQL',
          true
        )
      ],
      {
        description:
          'Returns up to 20 ranked links as Markdown. For pagination or JSON use GET /api/v1/resources.',
        media: 'text/markdown',
        errors: { 400: content('Missing, blank or overlong query.', text, 'text/plain') }
      }
    )
  },
  '/llms.txt': download('getAgentIndex', 'Read the compact resource and API index', 'text/plain'),
  '/llms-full.txt': catalogExport(false),
  '/api/llms-full.txt': catalogExport(true),
  '/markdown': download(
    'readArchiveMarkdown',
    'Read the first catalog page as Markdown',
    'text/markdown'
  ),
  '/markdown/resource/{slug}': {
    get: operation(
      docs,
      'readResourceMarkdown',
      'Read a resource profile as Markdown',
      text,
      [parameter('slug', text, 'Resource identifier.', 'leetcode.com', true, 'path')],
      { media: 'text/markdown', errors: { 404: empty('Unknown resource.') } }
    )
  },
  '/markdown/resources/{category}/{topic}': {
    get: operation(
      docs,
      'readTopicMarkdown',
      'Read a topic collection as Markdown',
      text,
      [
        parameter('category', text, 'Category ID.', 'interactive', true, 'path'),
        parameter('topic', text, 'Topic ID.', 'coding-exercises', true, 'path')
      ],
      {
        description:
          'Category, price-filtered and numbered collection routes also support Accept: text/markdown on the original archive URL.',
        media: 'text/markdown',
        errors: { 404: empty('Unknown collection.') }
      }
    )
  },
  '/.well-known/api-catalog': download(
    'getApiCatalog',
    'Discover the API description and documentation',
    'application/linkset+json'
  ),
  '/.well-known/agent-card.json': download(
    'getA2aCard',
    'Discover A2A skills and protocol versions',
    'application/json'
  ),
  '/.well-known/mcp/server-card.json': download(
    'getMcpCard',
    'Discover the remote MCP server',
    'application/json'
  ),
  '/.well-known/ard.json': download(
    'getAgentRegistry',
    'Read the agent registry descriptor',
    'application/json'
  ),
  '/.well-known/agent-skills/index.json': download(
    'getSkillIndex',
    'List agent skills and integrity digests',
    'application/json'
  ),
  '/.well-known/agent-skills/search-csbuddy/SKILL.md': download(
    'getSearchSkill',
    'Read the catalog search skill',
    'text/markdown'
  ),
  '/api/webmcp': {
    get: operation(
      agents,
      'listBrowserTools',
      'Inspect the eight browser tool definitions',
      array(ref('ToolDefinition'))
    ),
    post: {
      ...operation(agents, 'callBrowserTool', 'Call a named browser tool', readToolResult, [], {
        description:
          'Read-only JSON interface used by WebMCP. Each tool has its own strict input schema. Maximum body size is 8192 bytes.',
        errors: Object.fromEntries(
          [400, 404, 409, 413, 415].map((status) => [
            status,
            content('Invalid request, unavailable resource or expired publication.', ref('Error'))
          ])
        )
      }),
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: readToolBody,
            example: { tool: 'get_resource_details', input: { slug: 'leetcode.com' } }
          }
        }
      }
    }
  },
  '/a2a': {
    post: {
      ...operation(
        agents,
        'sendA2aMessage',
        'Send an agent-to-agent search message',
        ref('RpcReply'),
        [
          parameter(
            'A2A-Version',
            { type: 'string', enum: ['1.0'] },
            'Negotiated A2A protocol version.',
            '1.0',
            true,
            'header'
          )
        ],
        {
          description:
            'Use SendMessage for a direct search response. JSON-RPC errors may use HTTP 200. Browser requests must come from the configured site origin.',
          errors: {
            ...rpcErrors,
            204: empty('Notification accepted.'),
            400: empty('Invalid JSON.')
          }
        }
      ),
      requestBody: {
        required: true,
        content: { 'application/json': { schema: ref('RpcRequest'), example: message } }
      }
    }
  },
  '/mcp': {
    post: {
      ...operation(agents, 'callMcp', 'Call the stateless MCP search server', ref('RpcReply'), [], {
        description:
          'Use a Streamable HTTP MCP client with Accept: application/json, text/event-stream. Initialize, list tools, then call search_resources with q for Markdown or any WebMCP tool for JSON. Browser requests must come from the configured site origin.',
        errors: {
          ...rpcErrors,
          202: empty('Notification accepted.'),
          400: empty('Invalid MCP request.'),
          406: empty('Client must accept JSON and event streams.')
        }
      }),
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: ref('RpcRequest'),
            examples: {
              initialize: { value: initialize },
              search: {
                value: {
                  jsonrpc: '2.0',
                  id: 2,
                  method: 'tools/call',
                  params: { name: 'search_resources', arguments: { q: 'SQL' } }
                }
              }
            }
          }
        }
      }
    }
  }
}
