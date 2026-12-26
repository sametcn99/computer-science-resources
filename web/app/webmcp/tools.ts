import { learningFormat } from '../learning'
import { previewFor } from '../live-metadata'
import { categoryRecord } from '../category-record'
import { z } from 'zod'
import { all, pages, sections } from '../catalog'
import { resources, similarResources } from '../recommendations'
import { searchFeed } from '../rss/query'
import { catalogDatabase, queryCatalog } from '../search-db/catalog'
import { json } from '../search-db/common'
import { pageSize, resourcePath, type Entry } from '../shared'
import { inputs, type ToolName } from './schema'

function failure(error: string, status: number) {
  return Response.json({ error }, { status })
}

function define<Schema extends z.ZodType>(
  schema: Schema,
  run: (data: z.output<Schema>) => Response | Promise<Response>
) {
  return (input: unknown) => {
    const parsed = schema.safeParse(input)
    if (!parsed.success) return failure('Arguments do not match the tool’s input schema.', 400)
    return run(parsed.data)
  }
}

function resource(row: Entry) {
  const { name, slug, url, description, price, category, topic } = row
  return {
    name,
    slug,
    path: resourcePath(row),
    url,
    description,
    price,
    category,
    topic,
    subtopic: row.subtopic
  }
}

const directory = {
  all: { path: '/', count: all.length },
  categories: sections.map(categoryRecord)
}

function nextPage(page: number, total: number) {
  return page * pageSize < total ? page + 1 : null
}

function rssError(response: Response) {
  return response.status === 409
    ? failure('This RSS publication expired. Start again without a version or cursor.', 409)
    : failure('The combined RSS filters exceed the supported limits.', 400)
}

function details(slug: string, include?: string) {
  const profile = resources.get(slug)
  if (!profile) return
  const row = profile.row
  return {
    ...resource(row),
    summary: profile.summary,
    labels: profile.labels,
    checked: row.accessCheck?.date,
    exercise: row.exercise,
    topics: profile.topics,
    format: learningFormat(slug),
    related: include?.includes('related') ? similarResources(profile).map(resource) : undefined,
    preview: include?.includes('preview') ? previewFor(row.url) : undefined
  }
}

const tools = {
  list_resource_categories: define(inputs.list_resource_categories, () => json(directory)),
  browse_collection: define(
    inputs.browse_collection,
    async ({ collection, query, price, sort, page, view }) => {
      const scope = pages.get(collection)?.collection
      if (!scope || scope.base !== collection)
        return failure('Collection not found. Use a path from list_resource_categories.', 404)
      const result = await catalogDatabase()
      const order = { relevance: '0', name_asc: '1', name_desc: '2' }[sort]
      const match = queryCatalog(result, query, scope.base, scope.price ?? price, order, page)
      if (!match) return failure('Collection not found.', 404)
      return json({
        collection: scope.base,
        page: match.page,
        nextPage: nextPage(match.page, match.total),
        total: match.total,
        suggestion: match.suggestion,
        resources:
          view === 'compact'
            ? match.rows.map(({ slug, name, price, url }) => ({ slug, name, price, url }))
            : match.rows.map(resource)
      })
    }
  ),
  get_resource_details: define(inputs.get_resource_details, ({ slug, include }) => {
    const result = details(slug, include)
    return result
      ? json(result)
      : failure('Resource not found. Use a slug from browse_collection.', 404)
  }),
  get_resource_details_batch: define(inputs.get_resource_details_batch, ({ slugs }) =>
    json({
      results: slugs.map((slug) => details(slug) ?? { slug, error: 'Resource not found.' })
    })
  ),
  get_rss_facets: define(inputs.get_rss_facets, async ({ version, scope }) => {
    const params = new URLSearchParams({ mode: 'facets' })
    if (version) params.set('version', version)
    const response = searchFeed(params, pageSize, false, scope === 'topics' ? 'compact' : 'full')
    if (!response.ok) return rssError(response)
    if (scope === 'topics') return response
    const data = await response.json()
    return json({ ...data, sources: data.sources.map(([url, name]: string[]) => ({ url, name })) })
  }),
  find_related_resources: define(inputs.find_related_resources, ({ slug, limit }) => {
    const profile = resources.get(slug)
    if (!profile) return failure('Resource not found. Use a slug from browse_collection.', 404)
    return json({ slug, resources: similarResources(profile, limit).map(resource) })
  }),
  list_rss_sources: define(inputs.list_rss_sources, async ({ query, page, version }) => {
    const params = new URLSearchParams({ mode: 'sources' })
    if (version) params.set('version', version)
    const response = searchFeed(params)
    if (!response.ok) return rssError(response)
    const publication: { version: string; sources: [string, string][] } = await response.json()
    const term = query.toLowerCase()
    const sources = publication.sources.filter(
      ([url, name]) => name.toLowerCase().includes(term) || url.toLowerCase().includes(term)
    )
    const current = Math.min(page, Math.max(1, Math.ceil(sources.length / pageSize)))
    return json({
      version: publication.version,
      page: current,
      nextPage: nextPage(current, sources.length),
      total: sources.length,
      sources: sources
        .slice((current - 1) * pageSize, current * pageSize)
        .map(([url, name]) => ({ url, name }))
    })
  }),
  search_rss_posts: define(
    inputs.search_rss_posts,
    ({ query, sources, topics, since, sort, version, after, limit, view }) => {
      if (after !== undefined && version === undefined)
        return failure('Include the publication version when using an RSS cursor.', 400)
      const params = new URLSearchParams({ q: query, sort: sort === 'oldest' ? 'old' : 'new' })
      for (const source of sources) params.append('source', source)
      for (const topic of topics) params.append('topic', topic)
      if (since) params.set('since', since)
      if (version) params.set('version', version)
      if (after !== undefined) params.set('after', String(after))
      const response = searchFeed(params, limit, false, view)
      return response.ok ? response : rssError(response)
    }
  )
} satisfies Record<ToolName, (input: unknown) => Response | Promise<Response>>

const call = z.strictObject({ tool: z.string(), input: z.unknown() })

export function executeTool(payload: unknown) {
  const parsed = call.safeParse(payload)
  if (!parsed.success) return failure('Expected a tool name and an input object.', 400)
  const { tool, input } = parsed.data
  if (!Object.hasOwn(tools, tool)) return failure('Unknown WebMCP tool.', 404)
  return tools[tool as ToolName](input)
}
