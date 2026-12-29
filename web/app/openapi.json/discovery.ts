import { maxQuery } from '../../../shared/search'
import { operation, parameter, ifNoneMatch, unchanged, bad, stale, empty } from './operations'
import { array, object, ref, choice, text, integer, url, nullableInt, bool } from './models'

const version = parameter('version', text, 'Return the version from the previous response.')
const cursor = parameter(
  'cursor',
  { ...integer, minimum: 0 },
  'Use the next cursor with the same version and public query.'
)
const compact = object(
  {
    title: text,
    url,
    source: object({ name: text, url, topic: text }),
    published: text,
    author: text,
    publisherUrl: url,
    articleId: text,
    expiresAt: integer,
    story: integer
  },
  ['title', 'url', 'published', 'source']
)
const card = object({ name: text, href: text, url, topic: text, addedAt: text })
const unavailable = { 503: empty('RSS discovery data is unavailable.') }
export const discoveryPaths = {
  '/discovery/search.json': {
    get: operation(
      'Archive views',
      'searchDiscovery',
      'Search public resources or retained articles',
      object({
        version: text,
        rows: array({ anyOf: [ref('Entry'), ref('Post')] }),
        next: nullableInt,
        total: integer
      }),
      [
        parameter(
          'scope',
          choice('articles', 'resources'),
          'Public search provider.',
          'articles',
          true
        ),
        parameter(
          'q',
          { ...text, maxLength: maxQuery },
          'Public terms and operators. Omit browser-only predicates.',
          'docker networking source:personal-blog'
        ),
        parameter(
          'size',
          { ...integer, minimum: 1, maximum: 72, default: 5 },
          'Maximum number of results.'
        ),
        cursor,
        version
      ],
      {
        description:
          'Supports straight quoted phrases, site, -site, tech, language, source and is:independent. Articles also support author, type, before and after. Saved items, follows, read marks and notes stay on the device. Existing feed filters and delivery recipes use their own syntax.',
        errors: { ...bad, ...stale, ...unavailable }
      }
    )
  },
  '/discovery/brief.json': {
    get: operation(
      'Archive views',
      'getDiscoveryBrief',
      'Read the public Start page summary or a later batch',
      object({
        version: text,
        updated: text,
        unavailable: bool,
        posts: array(compact),
        resources: array(card),
        suggestions: array(object({ title: text, options: array(card) })),
        nextPosts: nullableInt,
        nextResources: nullableInt
      }),
      [
        parameter(
          'part',
          choice('posts', 'resources'),
          'For later batches only. Provide cursor and version together.'
        ),
        cursor,
        version,
        ifNoneMatch
      ],
      {
        description:
          'Returns up to 48 rows per list. Use nextPosts or nextResources to load another batch. No reader state or visit times are accepted.',
        errors: { ...bad, ...stale, ...unchanged }
      }
    )
  },
  '/discovery/calendar.json': {
    get: operation(
      'Archive views',
      'getPublisherCalendar',
      'Inspect retained activity for the last 30 UTC dates',
      object(
        {
          version: text,
          name: text,
          days: array(object({ day: text, count: integer })),
          rows: array(compact),
          selected: text,
          updated: text,
          missing: bool,
          coverage: array(text),
          outage: bool,
          checked: integer,
          changed: bool
        },
        ['version', 'name', 'days', 'rows', 'coverage', 'missing', 'outage', 'changed', 'updated']
      ),
      [
        parameter('publisher', url, 'Exact credited publisher URL.', 'https://jvns.ca/', true),
        parameter('day', { ...text, format: 'date' }, 'UTC date within the current calendar.'),
        version,
        ifNoneMatch
      ],
      {
        description:
          'The selected day and counts share a publication snapshot. A version change refreshes both and sets changed. The current day is partial. Missing records can reflect the 20-post feed cap or refresh failures.',
        errors: { ...bad, ...unchanged, ...unavailable }
      }
    )
  }
}
