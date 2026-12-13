import { maxQuery } from '../../../shared/search'
import { maxSources, maxTopics } from '../rss/filters'
import { rssTopic, array, choice, integer, object, ref, text, nullableText, url } from './models'
import {
  bad,
  content,
  empty,
  ifNoneMatch,
  unchanged,
  listOfPairs,
  missing,
  operation,
  parameter,
  stale,
  tuple
} from './operations'

const query = parameter('q', { ...text, maxLength: maxQuery }, 'Search keywords.')
const collection = parameter(
  'collection',
  { ...text, default: '/' },
  'Archive path from the category directory.'
)
const slug = parameter(
  'slug',
  text,
  'Resource identifier from a search result.',
  'leetcode.com',
  true
)
const page = parameter('page', { ...integer, minimum: 1, default: 1 }, 'One-based page.')
const ids = parameter(
  'pick',
  text,
  'Comma-separated positive row IDs, up to 24. Returns a rows object in the supplied order.'
)
function publicationExport(alias: boolean) {
  const suffix = alias ? 'Alias' : ''
  const note = alias ? ' (alias of /rss/posts.json)' : ''
  const errors = { ...unchanged, 503: empty('Publication temporarily unavailable.') }
  return {
    get: operation(
      'RSS reader',
      'exportPosts' + suffix,
      'Download the complete current article publication' + note,
      array(ref('Post')),
      [ifNoneMatch],
      {
        description:
          'Supports gzip and conditional requests. For incremental reads use the paginated article search.',
        errors
      }
    ),
    head: {
      tags: ['RSS reader'],
      operationId: 'headPosts' + suffix,
      summary: 'Check publication headers' + note,
      parameters: [ifNoneMatch],
      responses: { 200: empty('Current publication headers.'), ...errors }
    }
  }
}
export const dataPaths = {
  '/about/coverage.json': {
    get: operation(
      'Project',
      'getTopicCoverage',
      'Count resources by topic and price',
      array(object({ name: text, path: text, free: integer, freemium: integer, paid: integer }))
    )
  },
  '/openapi.json': {
    get: operation('Discovery and exports', 'getOpenApi', 'Download the OpenAPI 3.1 document', {
      type: 'object',
      required: ['openapi', 'info', 'paths', 'components']
    })
  },
  '/api/v1': {
    get: operation(
      'Project',
      'getApiIndex',
      'Discover public API entry points',
      object({
        name: text,
        version: text,
        repository: url,
        license: text,
        links: { type: 'object', additionalProperties: url }
      })
    )
  },
  '/api/v1/categories/{category}': {
    get: operation(
      'Catalog',
      'getCategory',
      'Read one category and its topics',
      ref('Category'),
      [parameter('category', text, 'Category ID from the directory.', 'interactive', true, 'path')],
      { errors: { 404: content('Unknown category.', ref('Error')) } }
    )
  },
  '/api/v1/rss/article': {
    get: operation(
      'RSS reader',
      'getArticle',
      'Look up one article by its original URL',
      ref('Post'),
      [
        parameter(
          'url',
          { ...url, maxLength: 4096 },
          'Copy the original URL from an RSS search response.',
          undefined,
          true
        ),
        parameter('version', text, 'Publication version from that search.')
      ],
      {
        description:
          'Looks up an article in the published local feed. It returns the stored summary and source.',
        errors: {
          400: content('Invalid article URL.', ref('Error')),
          404: content('Article not found.', ref('Error')),
          409: content('Publication expired.', ref('Error'))
        }
      }
    )
  },

  '/api/v1/stats': {
    get: operation(
      'Catalog',
      'getCatalogStats',
      'Count resources, categories and topics',
      ref('CatalogStats'),
      [],
      { description: 'Unique resource URLs and a breakdown by price across the catalog.' }
    )
  },
  '/api/v1/popular': {
    get: operation(
      'Catalog',
      'getPopularPicks',
      'List popular picks for a collection',
      ref('Popular'),
      [collection],
      {
        description:
          'Up to five picks using the same ranking and source diversity rules as the archive.',
        errors: { 404: content('Unknown public collection.', ref('Error')) }
      }
    )
  },
  '/suggestions.json': {
    get: operation(
      'Catalog',
      'suggestResources',
      'Autocomplete a resource name',
      array(ref('Entry')),
      [
        parameter(
          'q',
          { ...text, minLength: 1, maxLength: maxQuery },
          'Words or a partial name.',
          'algorithms',
          true
        )
      ],
      { description: 'Up to five suggestions.', errors: bad }
    )
  },
  '/preview.json': {
    get: operation(
      'Catalog',
      'getResourcePreview',
      'Read cached publisher metadata',
      ref('Preview'),
      [
        slug,
        parameter('If-None-Match', text, 'Previous preview ETag.', undefined, false, 'header')
      ],
      {
        description:
          'Returns null when metadata is unavailable for a known resource. Use /api/v1/resources/{slug}?include=related,preview for a combined read.',
        errors: { ...missing, 304: empty('Preview unchanged.') }
      }
    )
  },
  '/related.json': {
    get: operation(
      'Catalog',
      'pageRelatedResources',
      'Page through related resources',
      object({
        rows: array(ref('Entry')),
        more: { type: 'boolean' },
        posts: array(
          object({
            articleId: text,
            expiresAt: integer,
            title: text,
            published: text,
            source: object({ name: text, url, topic: text, subtopic: text }, [
              'name',
              'url',
              'topic'
            ])
          })
        )
      }),
      [slug, page],
      {
        description:
          'Six alternatives per page with up to six recent RSS posts from those resources. Continue while more is true.',
        errors: { ...bad, ...missing }
      }
    )
  },
  '/collection-search.json': {
    get: operation(
      'Archive views',
      'getCollectionWindow',
      'Read a ranked or grouped archive window',
      {
        anyOf: [
          ref('CatalogRows'),
          object({ version: nullableText }),
          object({ rows: array(ref('Entry')) }),
          listOfPairs(integer, url),
          listOfPairs(integer, integer)
        ]
      },
      [
        collection,
        query,
        parameter('price', choice('all', 'free', 'freemium', 'paid'), 'Access price filter.'),
        parameter(
          'sort',
          choice('0', '1', '2'),
          '0 relevance, 1 name ascending, 2 name descending.'
        ),
        page,
        parameter(
          'mode',
          choice('ranking', 'stacked', 'keys', 'runs'),
          'Omit for a flat page. stacked returns up to 24 positions and 96 resources per page. Use pageCount for navigation, slots for total group count and stacks for collapsed groups. ranking returns the current ranking version, keys returns ID/URL pairs and runs gives the start index and length of each source group.'
        ),
        parameter(
          'rank',
          { ...text, pattern: '^(latest|[a-f0-9]{64})$' },
          'Pin the version from mode=ranking or request latest and read X-Catalog-Rank (editorial means omit rank).'
        ),
        ids
      ],
      { errors: { ...bad, ...missing, ...stale } }
    )
  },
  '/api/v1/rss/topics': {
    get: operation(
      'RSS reader',
      'listRssTopics',
      'Discover topics in the current publication',
      ref('RssTopics'),
      [ifNoneMatch],
      {
        errors: unchanged,
        description:
          'Returns topic counts with optional subtopics. Filter by parent name or combine the names as Personal Blogs / Databases. Parent counts include all children.'
      }
    )
  },
  '/api/v1/rss/presets': {
    get: operation(
      'RSS reader',
      'listReaderPresets',
      'List the built-in reader views',
      array(ref('Preset')),
      [],
      {
        description:
          'Includes publisher, topic and date filters. Read and saved flags belong to the reader’s own browser.'
      }
    )
  },
  '/rss/meta.json': {
    get: operation(
      'RSS reader',
      'getPublication',
      'Get the RSS version and article count',
      ref('Publication'),
      [
        parameter(
          'resources',
          choice('1'),
          'Include groups of resource URLs with active posts. The first URL is the RSS source filter, followed by aliases sharing its feed.'
        )
      ],
      { description: 'An empty feed has count 0, version "empty" and an empty updated timestamp.' }
    )
  },
  '/rss/posts.json': publicationExport(false),
  '/api/rss/posts': publicationExport(true),
  '/go/{id}': {
    get: {
      tags: ['RSS reader'],
      operationId: 'openRssPublisher',
      summary: 'Open a stored publisher link and record an anonymous open',
      parameters: [
        parameter('id', text, 'Article ID from the RSS feed.', undefined, true, 'path'),
        parameter('via', choice('telegram', 'detail'), 'Link placement.')
      ],
      responses: {
        302: empty('Redirect to the article.'),
        404: empty('Unknown article.'),
        410: content('Article expired.', text, 'text/html')
      }
    }
  },
  '/api/rss/events': {
    post: {
      tags: ['RSS reader'],
      operationId: 'recordRssEvent',
      summary: 'Report a same-origin reader event',
      parameters: [
        parameter('id', text, 'Active article ID.', undefined, true),
        parameter(
          'via',
          choice('reader', 'most_read', 'homepage', 'view', 'share', 'save'),
          'Click placement, detail view, successful share or new save.',
          undefined,
          true
        )
      ],
      responses: {
        204: empty('Event received.'),
        400: empty('Invalid event.'),
        403: empty('Origin rejected.')
      }
    }
  },
  '/rss/most-read.json': {
    get: operation(
      'RSS reader',
      'getMostRead',
      'Rank articles by detail views and outbound opens',
      ref('PostPage'),
      [
        parameter('window', choice('24h', '7d'), 'Time window in hourly buckets. Defaults to 24h.'),
        query,
        parameter('topic', array(text), 'Repeat for each topic.'),
        parameter('source', array(url), 'Repeat for each publisher.'),
        parameter('after', { ...integer, minimum: 0 }, 'Offset from the previous response.')
      ],
      { errors: { ...bad, ...stale } }
    )
  },
  '/rss/search.json': {
    get: operation(
      'Archive views',
      'getRssWindow',
      'Read grouped RSS windows and publication keys',
      {
        anyOf: [
          ref('PostPage'),
          object({
            version: text,
            sources: listOfPairs(text, text),
            topics: array(rssTopic)
          }),
          object({ version: text, sources: listOfPairs(text, text) }),
          object({ rows: array(ref('Post')) }),
          array({ anyOf: [tuple(integer, url), tuple(integer, url, url)] }),
          object({ version: text, updated: text, count: integer, initial: array(ref('Post')) })
        ]
      },
      [
        query,
        parameter(
          'source',
          { ...array(url), maxItems: maxSources },
          'Repeat for each publisher URL.'
        ),
        parameter('topic', { ...array(text), maxItems: maxTopics }, 'Repeat for each topic.'),
        parameter('since', { type: 'string', format: 'date-time' }, 'UTC with milliseconds.'),
        parameter(
          'window',
          choice('24h', '7d'),
          'Rank by detail views plus outbound opens within this period.'
        ),
        parameter('sort', choice('new', 'old'), 'Newest or oldest first.'),
        parameter('after', { ...integer, minimum: 0 }, 'Position from the previous response.'),
        parameter('version', text, 'Pin a publication version.'),
        parameter(
          'mode',
          choice('page', 'keys', 'sources', 'facets', 'initial'),
          'Page of articles, ID/URL keys, URL/name publisher pairs, or initial publication manifest.'
        ),
        parameter('stack', choice('0', '1'), 'Group consecutive articles from one publisher.'),
        ids
      ],
      { errors: { ...bad, ...stale } }
    )
  },
  '/api/v1/sponsors': {
    get: operation(
      'Project',
      'getSponsors',
      'List public sponsors and placement information',
      ref('Sponsors')
    )
  },
  '/worker.json': {
    get: operation(
      'Project',
      'getWorkerStatus',
      'Read worker health and publication statistics',
      ref('Worker'),
      [],
      {
        description:
          'Public status used by the monitoring page. Queue timestamps and durations are in milliseconds.',
        errors: {
          503: content(
            'Worker or publication unavailable. May contain only healthy: false.',
            ref('Worker')
          )
        }
      }
    )
  },
  '/site-icon/{host}': {
    get: {
      ...operation('Project', 'getSiteIcon', 'Get a publisher icon', {}, [
        ifNoneMatch,
        parameter(
          'host',
          { ...text, pattern: '^[a-z0-9.-]{1,253}$' },
          'Publisher hostname.',
          'leetcode.com',
          true,
          'path'
        )
      ]),
      responses: {
        200: {
          description: 'Cached icon or generated initial.',
          content: {
            'image/webp': { schema: { type: 'string', format: 'binary' } },
            'image/svg+xml': { schema: text }
          }
        },
        304: empty('Icon unchanged.'),
        ...bad
      }
    }
  }
}
