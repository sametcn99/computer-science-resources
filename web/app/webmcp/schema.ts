import { z } from 'zod'
import { prices } from '../../../shared/resources'
import { maxQuery } from '../../../shared/search'
import { maxSources, maxTopics } from '../rss/filters'

const query = z.string().trim().max(maxQuery)
const page = z.number().int().min(1).max(10_000).default(1)
const slug = z.string().min(1).max(512).describe('The slug returned by a catalog tool.')
const version = z.string().min(1).max(128)

export const inputs = {
  list_resource_categories: z.strictObject({}),
  browse_collection: z.strictObject({
    collection: z
      .string()
      .min(1)
      .max(256)
      .default('/')
      .describe('A collection path from list_resource_categories.'),
    query: query.default('').describe('Words to find in the collection.'),
    price: z.enum(['all', ...prices]).default('all'),
    sort: z.enum(['relevance', 'name_asc', 'name_desc']).default('relevance'),
    page
  }),
  get_resource_details: z.strictObject({ slug }),
  find_related_resources: z.strictObject({
    slug,
    limit: z.number().int().min(1).max(12).default(6)
  }),
  list_rss_sources: z.strictObject({
    query: query.default('').describe('Filter by source name or URL.'),
    page,
    version: version.optional().describe('The publication version returned on the first page.')
  }),
  search_rss_posts: z.strictObject({
    query: query.default('').describe('Words to find in recent posts.'),
    sources: z
      .array(z.url({ protocol: /^https?$/ }).max(2048))
      .max(maxSources)
      .default([]),
    topics: z.array(z.string().min(1).max(256)).max(maxTopics).default([]),
    since: z.iso
      .datetime({ precision: 3 })
      .optional()
      .describe('Earliest publication time in UTC.'),
    sort: z.enum(['newest', 'oldest']).default('newest'),
    version: version.optional().describe('The publication version returned on the first page.'),
    after: z
      .number()
      .int()
      .min(1)
      .max(Number.MAX_SAFE_INTEGER)
      .optional()
      .describe('The next cursor from the previous page. Keep the filters and version the same.')
  })
}

export type ToolName = keyof typeof inputs

const descriptions: Record<ToolName, string> = {
  list_resource_categories:
    'Discover catalog categories and topics with their collection paths and resource counts.',
  browse_collection:
    'Find learning resources by topic, search term, or price and browse a page of results.',
  get_resource_details:
    'Read a catalog resource’s complete description, pricing and topic memberships.',
  find_related_resources: 'Find alternative resources for a specific catalog resource.',
  list_rss_sources:
    'Discover publishers in the current RSS feed and get the source URLs for filtering posts.',
  search_rss_posts:
    'Find recent articles in the public RSS feed by keyword, publisher, topic or publication date.'
}

export const definitions = (Object.keys(inputs) as ToolName[]).map((name) => ({
  name,
  description: descriptions[name],
  inputSchema: z.toJSONSchema(inputs[name], { io: 'input' }),
  annotations: {
    readOnlyHint: true,
    untrustedContentHint: name === 'list_rss_sources' || name === 'search_rss_posts'
  }
}))
