import { prices } from '../shared'

export type Schema = Record<string, unknown>
export const text = { type: 'string' }
export const integer = { type: 'integer' }
export const nullableText = { type: ['string', 'null'] }
export const nullableInt = { type: ['integer', 'null'] }
export const bool = { type: 'boolean' }
export const url = { type: 'string', format: 'uri' }
export const array = (items: Schema) => ({ type: 'array', items })
export const ref = (name: string) => ({ $ref: '#/components/schemas/' + name })
export function object(properties: Record<string, Schema>, required = Object.keys(properties)) {
  return { type: 'object', properties, required }
}
export const choice = (...values: string[]) => ({ type: 'string', enum: values })
const price = choice(...prices)
const entry = { name: text, url, slug: text, description: text, price, category: text, topic: text }
const node = { id: text, name: text, count: integer, path: text }
export const rssTopic = object(
  { name: text, count: integer, subtopics: array(object({ name: text, count: integer })) },
  ['name', 'count']
)
const source = object({ name: text, url })
const numbered = { page: integer, nextPage: nullableInt, total: integer }
const filters = object(
  {
    tab: choice('All', 'Unread', 'Saved', 'Most Read'),
    window: choice('24h', '7d'),
    query: text,
    topics: array(text),
    sources: array(url),
    days: text,
    oldest: bool
  },
  ['tab', 'query', 'topics', 'sources', 'days', 'oldest']
)
const metrics = { type: ['object', 'null'], additionalProperties: true }
const loop = object({
  healthy: bool,
  heartbeat: nullableInt,
  last: {
    anyOf: [
      object({ finished: integer, duration: integer, attempts: integer, failures: integer }),
      { type: 'null' }
    ]
  },
  metrics
})
export const schemas = {
  Error: object({ error: text }),
  Entry: object(
    {
      ...entry,
      exercise: text,
      labels: array(text),
      addedAt: { type: 'string', format: 'date-time' },
      canonicalSlug: text
    },
    [...Object.keys(entry), 'addedAt']
  ),
  Resource: object({ ...entry, path: text, subtopic: text }, [...Object.keys(entry), 'path']),
  Batch: object({
    results: array({ oneOf: [ref('ResourceDetail'), object({ slug: text, error: text })] })
  }),
  Facets: object(
    {
      version: text,
      sources: array(source),
      topics: array(rssTopic),
      platforms: array(rssTopic)
    },
    ['version', 'topics']
  ),
  ResourceDetail: object(
    {
      format: text,
      labels: array(text),
      checked: text,
      related: array(ref('Resource')),
      preview: ref('Preview'),
      ...entry,
      path: text,
      subtopic: text,
      summary: text,
      exercise: text,
      topics: array(object({ id: text, name: text, path: text, category: text }))
    },
    [...Object.keys(entry), 'path', 'summary', 'topics']
  ),
  Category: object({
    ...node,
    topics: array(object({ ...node, subtopics: array(object(node)) }, Object.keys(node)))
  }),
  Categories: object({
    all: object({ path: text, count: integer }),
    categories: array(ref('Category'))
  }),
  ResourcePage: object(
    {
      ...numbered,
      collection: text,
      suggestion: text,
      resources: array({ anyOf: [ref('Resource'), object({ name: text, slug: text, url, price })] })
    },
    [...Object.keys(numbered), 'collection', 'resources']
  ),
  Related: object({ slug: text, resources: array(ref('Resource')) }),
  SourcePage: object({ ...numbered, version: text, sources: array(source) }),
  Post: object(
    {
      kind: choice('resource'),
      articleId: text,
      expiresAt: integer,
      publisherUrl: url,
      author: text,
      opens: {
        ...integer,
        description:
          'Credited detail views plus outbound opens. Website actions share one open per article per browser for 30 minutes. Verified social redirects have a separate 30-minute window.'
      },
      detailViews: integer,
      outboundOpens: integer,
      shares: integer,
      saves: integer,
      title: text,
      url,
      summary: text,
      published: nullableText,
      source: object({ name: text, url, topic: text, subtopic: text }, ['name', 'url', 'topic'])
    },
    ['title', 'url', 'summary', 'published', 'source']
  ),
  SearchPostPage: object({
    version: text,
    total: integer,
    rows: array({
      anyOf: [ref('Post'), object({ title: text, url, published: nullableText, source: text })]
    }),
    next: nullableInt
  }),
  PostPage: object({ version: text, total: integer, rows: array(ref('Post')), next: nullableInt }),
  Publication: object(
    {
      count: integer,
      updated: text,
      version: text,
      resources: array({ ...array(url), minItems: 1 }),
      followable: array(url)
    },
    ['count', 'updated', 'version']
  ),
  RssTopics: object({ version: text, topics: array(rssTopic), platforms: array(rssTopic) }),
  Preset: object({ id: text, name: text, filters }),
  Preview: {
    anyOf: [object({ title: text, description: text, site: text }, ['title']), { type: 'null' }]
  },
  CatalogStats: object({
    resources: integer,
    categories: integer,
    topics: integer,
    byPrice: object({ free: integer, freemium: integer, paid: integer })
  }),
  Sponsors: object({
    sponsors: array(
      object({
        login: text,
        name: nullableText,
        avatarUrl: url,
        kind: choice('User', 'Organization')
      })
    ),
    githubSponsorsUrl: url,
    contact: url,
    placements: array(object({ name: text, url }))
  }),
  Popular: object({ collection: text, resources: array(ref('Entry')) }),
  CatalogRows: object(
    {
      rows: array(ref('Entry')),
      total: integer,
      page: integer,
      slots: integer,
      pageCount: integer,
      stacks: {
        type: 'object',
        additionalProperties: integer,
        description:
          'Zero-based row index to stack size within this page. Other rows are individual cards.'
      },
      suggestion: text
    },
    ['rows', 'total', 'page']
  ),
  Worker: object(
    {
      healthy: bool,
      asOf: integer,
      schemaVersion: integer,
      rss: loop,
      metadata: loop,
      queues: array(
        object({
          kind: text,
          total: integer,
          checked: integer,
          failed: integer,
          due: integer,
          next: nullableInt,
          lastSuccess: nullableInt
        })
      ),
      sources: object({ total: integer, mapped: integer, pending: integer }),
      previews: integer,
      hosts: integer,
      images: integer,
      ranks: integer,
      posts: integer,
      published: text
    },
    ['healthy']
  ),
  ToolDefinition: object({
    name: text,
    description: text,
    inputSchema: { type: 'object' },
    outputSchema: { type: 'object' },
    annotations: object({ readOnlyHint: bool, untrustedContentHint: bool })
  }),
  RpcRequest: object(
    {
      jsonrpc: { const: '2.0' },
      id: { type: ['string', 'number', 'null'] },
      method: text,
      params: { type: 'object' }
    },
    ['jsonrpc', 'method']
  ),
  RpcReply: object(
    {
      jsonrpc: { const: '2.0' },
      id: { type: ['string', 'number', 'null'] },
      result: {},
      error: object({ code: integer, message: text })
    },
    ['jsonrpc', 'id']
  )
}
