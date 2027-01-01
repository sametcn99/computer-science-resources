import { deliveryHeaders, deliveryResponses } from './analytics'
import { validFacets } from '../../../shared/resource-facets'
import { maxQuery, queryHint } from '../../../shared/search'
import { maxSources, maxTopics } from '../rss/filters'
import {
  rssTopic,
  array,
  choice,
  integer,
  object,
  ref,
  text,
  nullableText,
  nullableInt,
  url
} from './models'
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

const readiness = (ready: boolean) =>
  object({
    ready: { type: 'boolean', const: ready },
    revision: {
      ...nullableText,
      pattern: '^[a-f0-9]{40}$',
      description: 'Deployed Git revision when available.'
    }
  })
const query = parameter('q', { ...text, maxLength: maxQuery }, queryHint)
const readerFilters = [
  query,
  parameter('source', { ...array(url), maxItems: maxSources }, 'Repeat for each publisher URL.'),
  parameter('topic', { ...array(text), maxItems: maxTopics }, 'Repeat for each topic.'),
  parameter('since', { type: 'string', format: 'date-time' }, 'UTC with milliseconds.'),
  parameter(
    'window',
    choice('24h', '7d'),
    'Rank by credited detail views plus outbound opens in hourly buckets. Repeat website opens in one browser count once in 30 minutes. Most Read defaults to 24h. Search uses chronological order when omitted.'
  ),
  parameter('after', { ...integer, minimum: 0 }, 'Position from the previous response.'),
  parameter('version', text, 'Publication version. Rankings can change as opens arrive.'),
  parameter('stack', choice('0', '1'), 'Group consecutive articles from one publisher.')
]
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
        submissionPolicy: {
          ...text,
          description: 'Eligibility and evidence for new community suggestions.'
        },
        links: {
          ...object({ submissionGuide: url, submitResource: url, correctResource: url }),
          additionalProperties: url
        }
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
          'Words or a partial name. ' + queryHint,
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
  '/profile/index.json': {
    get: operation(
      'RSS reader',
      'listProfilePublishers',
      'Read the public publisher directory and refresh status',
      array(
        object(
          {
            name: text,
            url,
            topic: text,
            feed: url,
            latest: text,
            checked: nullableInt,
            success: nullableInt,
            failures: nullableInt
          },
          ['name', 'url', 'topic']
        )
      ),
      [],
      { description: 'Publisher metadata only. The browser matches the local list of follows.' }
    )
  },
  '/profile/library.json': {
    get: operation(
      'Archive views',
      'listCollectionResources',
      'Browse the public resource directory for collections',
      array(object({ name: text, url, slug: text, price: text, topic: text, labels: array(text) })),
      [],
      {
        description:
          'The same catalog is returned to every reader. No personal collection contents are available.'
      }
    )
  },
  '/profile/posts.json': {
    get: operation(
      'RSS reader',
      'getProfilePostWindow',
      'Read a chronological window of public posts',
      object({
        version: text,
        updated: text,
        next: nullableInt,
        rows: {
          ...array({
            allOf: [
              ref('Post'),
              object({ tags: array(text), language: text, domain: text, key: text })
            ]
          }),
          maxItems: 72
        }
      }),
      [
        parameter('version', text, 'Publication version from the previous window.'),
        parameter(
          'after',
          { ...integer, minimum: 0 },
          'Copy the next cursor from the previous response.'
        )
      ],
      {
        errors: { ...bad, ...stale },
        description:
          'Follows and reading preferences are applied locally. Restart on status 409. An empty slice can have a continuation cursor.'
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
          array(choice(...validFacets)),
          object({ version: nullableText }),
          object({ rows: array(ref('Entry')) }),
          listOfPairs(integer, url),
          listOfPairs(integer, integer)
        ]
      },
      [
        collection,
        query,
        parameter(
          'tag',
          { ...array(choice(...validFacets)), maxItems: 16 },
          'Repeat to require all selected learning attributes.'
        ),
        parameter('price', choice('all', 'free', 'freemium', 'paid'), 'Access price filter.'),
        parameter(
          'sort',
          choice('0', '1', '2'),
          '0 relevance, 1 name ascending, 2 name descending.'
        ),
        page,
        parameter(
          'mode',
          choice('ranking', 'stacked', 'keys', 'runs', 'facets'),
          'Omit for a flat page. facets lists available tags for the collection. stacked returns up to 24 positions and 96 resources per page. Use pageCount for navigation, slots for total group count and stacks for collapsed groups. ranking returns the current ranking version, keys returns ID/URL pairs and runs gives the start index and length of each source group.'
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
          'Returns topic counts with optional subtopics. Filter by parent name or combine the names as Personal Blogs / Databases. Parent counts include all children. Pass a platform name such as DEV.to as a topic to match its publishers. Platform counts overlap topic counts.'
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
          'Include groups of resource URLs with active posts. The first URL is the RSS source filter, followed by aliases sharing its feed. The followable array lists catalog URLs with a pinned or successfully fetched feed, even without recent posts.'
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
      summary: 'Redirect to a stored publisher link',
      parameters: [
        parameter('id', text, 'Article ID from the RSS feed.', undefined, true, 'path'),
        parameter(
          'via',
          choice('telegram', 'discord', 'detail'),
          'Link placement. Missing, repeated or unrecognized values have an unknown source.'
        )
      ],
      responses: {
        302: empty(
          'Redirect to the article. Eligible navigations count as redirects. Only Telegram and Discord can also receive public open credit here.'
        ),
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
        ...deliveryHeaders,
        parameter('id', text, 'Active article ID.', undefined, true),
        parameter(
          'via',
          choice('reader', 'most_read', 'homepage', 'publisher', 'view', 'share', 'save'),
          'Use publisher for the original article button. Other events cover list clicks, detail views, successful shares and new saves.',
          undefined,
          true
        )
      ],
      responses: deliveryResponses
    }
  },
  '/rss/most-read.json': {
    get: operation(
      'RSS reader',
      'getMostRead',
      'Rank articles by detail views and outbound opens',
      ref('PostPage'),
      readerFilters,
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
            topics: array(rssTopic),
            platforms: array(rssTopic)
          }),
          object({ version: text, sources: listOfPairs(text, text) }),
          object({ rows: array(ref('Post')) }),
          array({
            anyOf: [
              tuple(integer, url),
              tuple(integer, url, url),
              tuple(integer, url, url, nullableInt, nullableText, text, nullableText, nullableInt)
            ]
          }),
          object({ version: text, updated: text, count: integer, initial: array(ref('Post')) })
        ]
      },
      [
        ...readerFilters,
        parameter('sort', choice('new', 'old'), 'Chronological order when window is omitted.'),
        parameter(
          'mode',
          choice('page', 'keys', 'sources', 'facets', 'initial'),
          'Page of articles, ID/URL keys, URL/name publisher pairs, or initial publication manifest.'
        ),
        parameter(
          'stories',
          choice('1'),
          'For the browser reader in chronological keys mode with X-CSBuddy-Reader set to 1. Returns position, URL, publisher, optional group, reason, title, optional author and expiry. The browser filters and groups these keys.'
        ),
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
  '/bot/keys.json': {
    get: operation(
      'Project',
      'getCrawlerKeys',
      'Read CSBuddyBot public signing keys',
      object({
        keys: array({
          ...object({
            kty: choice('OKP'),
            crv: choice('Ed25519'),
            use: choice('sig'),
            kid: { ...text, pattern: '^[A-Za-z0-9_-]{43}$' },
            x: { ...text, pattern: '^[A-Za-z0-9_-]{43}$' }
          }),
          additionalProperties: false
        })
      }),
      [],
      {
        media: 'application/jwk-set+json',
        description:
          'Public JSON Web Key Set for Ed25519 HTTP Message Signatures. An empty set means no signing key is available.'
      }
    )
  },
  '/bot/status.json': {
    get: operation(
      'Project',
      'getCrawlerStatus',
      'Read CSBuddyBot identity and seven-day activity',
      object({
        userAgent: text,
        verification: object({ algorithm: choice('Ed25519'), jwks: url }),
        daysUTC: { ...integer, const: 7 },
        sourceAccess: {
          description:
            'Current source coverage using unexpired robots.txt rules for the mapped feed or discovery page. Each source counts once. Redirect targets and previews are excluded.',
          oneOf: [
            { type: 'null' },
            object({ blocked: integer, evaluated: integer, total: integer })
          ]
        },
        totals: {
          oneOf: [
            { type: 'null' },
            object({
              requests: integer,
              robots: integer,
              blocked: integer,
              unchanged: integer,
              throttled: integer,
              failed: integer
            })
          ]
        }
      }),
      [],
      {
        description:
          'Current source access and aggregate request counts for the current UTC day and six preceding days. Totals are null when there is no recorded activity.'
      }
    )
  },
  '/health/live': {
    get: operation(
      'Project',
      'getWebLiveness',
      'Check whether the web process responds',
      object({ live: { type: 'boolean', const: true } })
    )
  },
  '/health/ready': {
    get: operation(
      'Project',
      'getWebReadiness',
      'Check whether the web instance can serve traffic',
      readiness(true),
      [],
      {
        description:
          'Checks catalog search and, when required, the latest stored RSS publication. A worker restart can leave this snapshot available. See /worker.json for worker health.',
        errors: {
          503: content(
            'Catalog search or the required RSS publication is unavailable.',
            readiness(false)
          )
        }
      }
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
