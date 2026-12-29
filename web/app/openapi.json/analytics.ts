import {
  detailKeys,
  actions,
  campaigns,
  depths,
  placements,
  sources,
  times
} from '../metrics/schema'
import { array, choice, integer, nullableInt, object, text, type Schema } from './models'
import { bad, empty, operation, parameter } from './operations'

const date = { type: 'string', format: 'date' }
const totals = { views: integer, clicks: integer }
const coverage = { html: integer, documents: integer }
const row = object({ day: text, ...totals, ...coverage, redirects: integer })
const opens = object({ credited: integer, repeat: integer })
const rank = object({ label: text, n: integer, href: text }, ['label', 'n'])
const previous = object({ ...totals, searches: integer, empty: integer, top: rank }, [
  'views',
  'clicks',
  'searches',
  'empty'
])
const summary = object({
  from: date,
  to: date,
  asOf: integer,
  since: nullableInt,
  qualitySince: integer,
  detailsSince: integer,
  spa: integer,
  details: object(Object.fromEntries(detailKeys.map((k) => [k, integer]))),
  ...coverage,
  delivery: object({
    accepted: integer,
    duplicate: integer,
    filtered: integer,
    rejected: integer,
    limited: integer,
    failed: integer
  }),
  redirects: object({ counted: integer, automatic: integer, unverified: integer, error: integer }),
  publisherSince: integer,
  publisherRedirects: integer,
  legacyRedirects: integer,
  websiteOpens: opens,
  socialOpens: opens,
  measuredRssViews: integer,
  measuredRssClicks: integer,
  live: integer,
  ...totals,
  searches: integer,
  empty: integer,
  rssViews: integer,
  rssClicks: integer,
  previous: { anyOf: [previous, { type: 'null' }] },
  hourly: array(row),
  daily: array(row),
  lists: { type: 'object', additionalProperties: array(rank) }
})
const id = {
  type: 'string',
  format: 'uuid',
  description: 'A new random UUID v4 per event. Only reuse it to retry the same delivery.'
}
const mode = choice('document', 'spa')
const source = choice(...sources)
const campaign = choice('', ...campaigns)
export const deliveryHeaders = [
  parameter(
    'X-Event-Id',
    id,
    'Single-delivery key. Required for publisher, reader, homepage and most_read clicks.',
    undefined,
    false,
    'header'
  ),
  parameter(
    'X-Open-Key',
    { ...id, description: 'Random UUID v4 per browser, article and 30-minute window.' },
    'Reuse for public website open credit within the window.',
    undefined,
    false,
    'header'
  ),
  parameter(
    'X-View-Mode',
    mode,
    'Navigation type for an article view.',
    undefined,
    false,
    'header'
  ),
  parameter(
    'X-View-Source',
    source,
    'Referral group for an article view.',
    undefined,
    false,
    'header'
  ),
  parameter(
    'X-View-Campaign',
    campaign,
    'Campaign group for an article view.',
    undefined,
    false,
    'header'
  )
]
export const deliveryResponses = {
  204: empty(
    'Accepted, already recorded or excluded by measurement preferences and traffic filters.'
  ),
  400: empty('Invalid event.'),
  403: empty('Same-origin requests only.'),
  429: empty('Traffic limit reached.'),
  503: empty('Storage unavailable. Retry once with the original delivery ID.')
}
function event(name: Schema, fields: Record<string, Schema> = {}) {
  return {
    ...object({ v: choice('1'), eventId: id, event: name, ...fields }),
    additionalProperties: false
  }
}
const links = ['resource_open', 'source_visit']
const path = {
  ...text,
  maxLength: 256,
  description: 'Known public path without search parameters or fragments.'
}
export const analyticsPaths = {
  '/api/analytics/summary': {
    get: operation(
      'Project',
      'getAnalyticsSummary',
      'Read aggregate CSBuddy activity',
      summary,
      [
        parameter(
          'from',
          date,
          'Inclusive UTC date within the last 90 calendar days. Defaults to six days ago.'
        ),
        parameter('to', date, 'Inclusive UTC date up to today. Defaults to today.')
      ],
      {
        description:
          'Native counts only. From qualitySince, html counts browser document requests at the origin, documents counts accepted full page loads, delivery counts POST outcomes and redirects separates user-activated RSS link requests from automated and unverified traffic. spa counts in-app views. Only periods from detailsSince include request classes, response status groups, filter and rejection reasons. Suspected requests are a subset of candidates and crawler rejections overlap rejection reasons. Earlier periods have no detailed breakdown. Clicks count catalog and RSS browser actions. Article button clicks (rssClicks and measuredRssClicks), matched-period article views (measuredRssViews), and social open diagnostics start at publisherSince. publisherRedirects includes legacyRedirects, previously grouped with clicks. See lists.publisher_redirects for sources. Earlier detail and unknown sources share the legacy label. Website and social open totals separate credits and repeats. Timestamps are milliseconds. Dates before since have no coverage. Hourly rows are available for a single day. Previous totals require two complete periods. Live counts span five minute buckets. Audience and feature groups below five are hidden.',
        errors: { ...bad, 503: empty('Reporting disabled or storage unavailable.') }
      }
    )
  },
  '/api/metrics': {
    post: {
      tags: ['Project'],
      operationId: 'recordNativeEvent',
      summary: 'Report a same-origin page view or action',
      description:
        'For CSBuddy browser code. Send up to 1024 bytes without cookies or personal data. Use the RSS event endpoint for individual article views.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              oneOf: [
                event(choice('page_view'), { path, mode, source, campaign }),
                event(choice('engagement'), {
                  duration: choice(...times),
                  depth: choice(...depths)
                }),
                event(choice(...links), { path, placement: choice(...placements) }),
                event(choice(...actions.filter((a) => !links.includes(a))))
              ]
            }
          }
        }
      },
      responses: { ...deliveryResponses, 413: empty('Body exceeds 1024 bytes.') }
    }
  }
}
