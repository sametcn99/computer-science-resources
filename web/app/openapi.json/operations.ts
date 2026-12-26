import { queryHint } from '../../../shared/search'
import { definitions, type ToolName } from '../webmcp/schema'
import { array, ref, type Schema } from './models'

export function parameter(
  name: string,
  schema: Schema,
  description: string,
  example?: unknown,
  required = false,
  location: 'query' | 'path' | 'header' = 'query'
) {
  return {
    name,
    in: location,
    required: location === 'path' || required,
    description,
    schema,
    ...(example === undefined ? {} : { example })
  }
}
export function content(description: string, schema: Schema, media = 'application/json') {
  return { description, content: { [media]: { schema } } }
}
export const empty = (description: string) => ({ description })
export function operation(
  tag: string,
  operationId: string,
  summary: string,
  schema: Schema,
  parameters: ReturnType<typeof parameter>[] = [],
  options: { description?: string; media?: string; errors?: Record<string, unknown> } = {}
) {
  return {
    tags: [tag],
    operationId,
    summary,
    description: options.description,
    parameters,
    responses: { 200: content('Successful response', schema, options.media), ...options.errors }
  }
}
export const ifNoneMatch = parameter(
  'If-None-Match',
  { type: 'string' },
  'Reuse the ETag from a previous response.',
  undefined,
  false,
  'header'
)
export const unchanged = { 304: empty('ETag matches. No response body.') }
export const bad = { 400: empty('Invalid parameter or combination of filters.') }
export const missing = { 404: empty('No matching resource or collection.') }
export const stale = { 409: empty('Snapshot expired. Restart without the cursor and version.') }
const toolErrors = {
  400: content('Invalid parameter or combination of filters.', ref('Error')),
  413: content('Body exceeds 8192 bytes.', ref('Error')),
  415: content('Expected application/json.', ref('Error')),
  404: content('Resource or collection not found.', ref('Error')),
  409: content('Publication expired. Restart without a version or cursor.', ref('Error'))
}
const restReads: Record<ToolName, [string, string, string, string, number[]]> = {
  get_resource_details_batch: [
    '/api/v1/resources/batch',
    'Catalog',
    'Read one to six resources in order',
    'Batch',
    [400, 413, 415]
  ],
  get_rss_facets: [
    '/api/v1/rss/facets',
    'RSS reader',
    'Read publishers and topic counts',
    'Facets',
    [400, 409]
  ],
  list_resource_categories: [
    '/api/v1/categories',
    'Catalog',
    'List categories and topics',
    'Categories',
    [400]
  ],
  browse_collection: [
    '/api/v1/resources',
    'Catalog',
    'Browse and search resources',
    'ResourcePage',
    [400, 404]
  ],
  get_resource_details: [
    '/api/v1/resources/{slug}',
    'Catalog',
    'Read a resource and its topic memberships',
    'ResourceDetail',
    [400, 404]
  ],
  find_related_resources: [
    '/api/v1/resources/{slug}/related',
    'Catalog',
    'Find related learning resources',
    'Related',
    [400, 404]
  ],
  list_rss_sources: [
    '/api/v1/rss/sources',
    'RSS reader',
    'List and search publishers',
    'SourcePage',
    [400, 409]
  ],
  search_rss_posts: [
    '/api/v1/rss/posts',
    'RSS reader',
    'Search articles with a versioned cursor',
    'SearchPostPage',
    [400, 409]
  ]
}
const hints: Record<string, string> = {
  view: 'Use compact for a list without descriptions or summaries. Defaults to full.',
  scope: 'Use topics for topic counts without the publisher directory.',
  query: queryHint,
  collection: 'Collection path from the category directory.',
  price: 'Access price filter.',
  sort: 'Result order.',
  page: 'One-based page number. Flat pages contain up to 24 results. Stacked catalog pages contain up to 24 groups and 96 resources.',
  slug: 'Resource slug returned by a catalog search.',
  include: 'Optional related resources, preview or both, separated by a comma.',
  limit: 'Maximum number of entries.',
  version: 'Publication version returned by the previous request.',
  after: 'Pass the previous next value together with its version.',
  since: 'Earliest timestamp in UTC with milliseconds.',
  sources: 'Repeat the parameter for each publisher URL.',
  topics: 'Repeat for each topic or qualified subtopic, such as Personal Blogs / Databases.'
}
export function resourceOperations() {
  const paths: Record<string, Record<string, unknown>> = {}
  for (const item of definitions) {
    const [path, tag, summary, model, statuses] = restReads[item.name]
    if (item.name === 'get_resource_details_batch') {
      paths[path] = {
        post: {
          ...operation(tag, item.name, summary, ref(model), [], {
            description: item.description,
            errors: { 400: toolErrors[400], 413: toolErrors[413], 415: toolErrors[415] }
          }),
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: item.inputSchema,
                example: { slugs: ['sqlbolt.com', 'sql-practice.com'] }
              }
            }
          }
        }
      }
      continue
    }
    const parameters = Object.entries(item.inputSchema.properties ?? {}).map(([key, schema]) =>
      parameter(
        key,
        schema as Schema,
        hints[key],
        key === 'slug'
          ? 'leetcode.com'
          : key === 'query' && item.name === 'browse_collection'
            ? 'SQL'
            : undefined,
        false,
        key === 'slug' ? 'path' : 'query'
      )
    )
    const cached = item.name === 'list_resource_categories' || item.name === 'get_rss_facets'
    if (cached) parameters.push(ifNoneMatch)
    paths[path] = {
      get: operation(tag, item.name, summary, ref(model), parameters, {
        description: item.description,
        errors: {
          ...(cached ? unchanged : {}),
          ...Object.fromEntries(statuses.map((s) => [s, toolErrors[s as keyof typeof toolErrors]]))
        }
      })
    }
  }
  return paths
}
export const readToolBody = {
  oneOf: definitions.map(({ name, inputSchema }) => ({
    type: 'object',
    properties: { tool: { const: name }, input: inputSchema },
    required: ['tool', 'input'],
    additionalProperties: false
  }))
}
export const readToolResult = { oneOf: Object.values(restReads).map(([, , , model]) => ref(model)) }
export const tuple = (...items: Schema[]) => ({
  type: 'array',
  prefixItems: items,
  minItems: items.length,
  maxItems: items.length
})
export const listOfPairs = (first: Schema, second: Schema) => array(tuple(first, second))
