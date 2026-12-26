import { z } from 'zod'
import { filterParams, maxFilterLength, maxSources, maxTopics, type Filters } from '../rss/filters'
import { maxQuery } from '../../../shared/search'
import { pageTool, publicContext } from './page-tools'
import { opened } from './results'

const url = z
  .url({ protocol: /^https?$/ })
  .max(4096)
  .refine((value) => {
    if (!URL.canParse(value)) return false
    const parsed = new URL(value)
    return !parsed.username && !parsed.password
  })
const text = z.string()
const fields = {
  query: text.trim().max(maxQuery).default(''),
  topics: z.array(text.trim().min(1).max(256)).max(maxTopics).default([]),
  sources: z.array(url.max(2048)).max(maxSources).default([])
}
const period = z.enum(['24h', '7d'])
const post = z.looseObject({
  title: text,
  url: text,
  published: text.nullable(),
  summary: text,
  source: z.looseObject({ name: text, url: text, topic: text }),
  articleId: text.optional(),
  opens: z.int().optional()
})
async function request(path: string, params: URLSearchParams, signal: AbortSignal) {
  const response = await fetch(path + '?' + params, { credentials: 'omit', signal })
  if (!response.ok)
    return {
      status: response.status,
      error:
        response.status === 409
          ? 'Publication expired. Restart without the version or cursor.'
          : response.status === 404
            ? 'Article not found in the publication.'
            : 'Check the article URL and filters.'
    }
  return response.json()
}
export function rssTools(
  lifetime: AbortSignal,
  current: () => Filters,
  preview: (filters: Filters) => boolean
) {
  return [
    publicContext(lifetime, () => {
      const { days, topics, sources, tab, window, oldest } = current()
      return tab === 'Saved' || tab === 'Unread'
        ? { area: 'rss' }
        : {
            area: 'rss',
            days,
            topics,
            sources: sources.filter((value) => {
              const u = URL.parse(value)
              return (
                u &&
                /^https?:$/.test(u.protocol) &&
                !u.username &&
                !u.password &&
                !u.search &&
                !u.hash
              )
            }),
            oldest,
            window: tab === 'Most Read' ? (window ?? '24h') : undefined
          }
    }),
    pageTool(
      'preview_rss_view',
      'Preview public filters in the RSS reader. The user can keep or undo the preview. Set window for Most Read.',
      z.strictObject({
        ...fields,
        days: z.enum(['', '1', '7', '30']).default(''),
        window: period.optional(),
        oldest: z.boolean().default(false)
      }),
      opened.extend({
        total: z.int(),
        filters: z.object({
          query: text,
          topics: z.array(text),
          sources: z.array(text),
          days: text,
          window: period.optional(),
          oldest: z.boolean()
        })
      }),
      lifetime,
      false,
      async (data, signal) => {
        if (data.window && data.oldest) return { error: 'Choose either Most Read or oldest first.' }
        const filters: Filters = { ...data, tab: data.window ? 'Most Read' : 'All' }
        if (filterParams(filters).toString().length > maxFilterLength)
          return { error: 'Shorten the filters.' }
        const since = filters.days
          ? new Date(Date.now() - Number(filters.days) * 86400000).toISOString()
          : ''
        const params = filterParams(filters, since)
        const results = await request('/rss/search.json', params, signal)
        if (results.error) return results
        signal.throwIfAborted()
        return preview(filters)
          ? { opened: true, saved: false, total: results.total, filters: data }
          : { error: 'Finish the current preview or dialog first.' }
      }
    ),
    pageTool(
      'get_most_read_posts',
      'Rank public articles by opens in the last 24h or 7d. Use next as after with unchanged filters. Rankings change, deduplicate by articleId.',
      z.strictObject({
        ...fields,
        window: period.default('24h'),
        after: z.int().min(0).optional(),
        since: z.iso.datetime({ precision: 3 }).optional(),
        limit: z.int().min(1).max(24).default(5)
      }),
      z.object({ version: text, total: z.int(), next: z.int().nullable(), rows: z.array(post) }),
      lifetime,
      true,
      async ({ window, after = 0, query, topics, sources, since, limit }, signal) => {
        const params = new URLSearchParams({ window, after: String(after), q: query })
        for (const topic of topics) params.append('topic', topic)
        for (const source of sources) params.append('source', source)
        if (since) params.set('since', since)
        const data = await request('/rss/most-read.json', params, signal)
        if (data.error || data.rows.length <= limit) return data
        return { ...data, rows: data.rows.slice(0, limit), next: after + limit }
      }
    ),
    pageTool(
      'get_rss_article',
      'Look up a public RSS article by the exact URL returned by a feed search. Pass version to pin the publication. Summaries may be restricted.',
      z.strictObject({ url, version: text.min(1).max(128).optional() }),
      post,
      lifetime,
      true,
      ({ url, version }, signal) =>
        request(
          '/api/v1/rss/article',
          new URLSearchParams(version ? { url, version } : { url }),
          signal
        )
    )
  ]
}
