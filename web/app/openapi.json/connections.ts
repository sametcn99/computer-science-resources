import { schema } from '../../../shared/connection-schema'
import { initial } from '../../../shared/connections'
import {
  array,
  choice,
  integer,
  nullableInt,
  nullableText,
  object,
  ref,
  text,
  url,
  type Schema
} from './models'
import { content, empty, operation, parameter, ifNoneMatch } from './operations'

const base = '/api/v1/rss/connections'
const item = base + '/{id}'
const tag = 'RSS Connections'
const id = { ...text, format: 'uuid' }
const token = {
  ...text,
  pattern: '^[a-f0-9]{64}$',
  description: 'Private value. Keep it out of logs and shared examples.'
}
const code = { ...text, pattern: '^[0-9]{6}$' }
const credentials = object({ id, token })
const config = schema.toJSONSchema({ io: 'input' })
const write = {
  ...config,
  required: config.required?.filter((key) => !['headers', 'secret', 'url'].includes(key)),
  properties: {
    ...config.properties,
    preview: {
      ...choice('start', 'send'),
      description: 'Start a draft challenge or send a test without saving.'
    },
    draftId: token,
    draftCode: code
  }
}
const delivery = object({
  id: text,
  status: text,
  code: integer,
  created: integer,
  due: nullableInt,
  duration: nullableInt,
  attempts: integer,
  attempted: nullableInt
})
const details = {
  id,
  status: choice('pending', 'active', 'paused', 'stopped'),
  deleteAt: nullableInt,
  pauseReason: nullableText,
  host: text,
  feedToken: nullableText,
  stats: object({
    lastDelivered: nullableInt,
    delivered: integer,
    failed: integer,
    pending: integer
  }),
  config: ref('ConnectionConfig'),
  deliveries: array(delivery)
}
export const connectionSchemas = {
  ConnectionConfig: config,
  ConnectionWrite: write,
  ConnectionCreate: {
    allOf: [
      ref('ConnectionWrite'),
      {
        if: object({ feedOnly: { const: true } }),
        // biome-ignore lint/suspicious/noThenProperty: JSON Schema conditional keyword.
        then: { not: { required: ['preview'] } },
        else: object({ url: { ...url, minLength: 1 } })
      }
    ]
  },
  ConnectionDetails: object(
    { ...details, lastAttempt: integer, lastCode: integer },
    Object.keys(details)
  ),
  ConnectionCredentials: credentials,
  ConnectionPreview: {
    oneOf: [object({ draftId: token }), object({ sent: { const: true }, code: integer })]
  },
  PersonalFeed: object({
    version: { const: 'https://jsonfeed.org/version/1.1' },
    title: text,
    home_page_url: url,
    feed_url: url,
    items: array(
      object(
        {
          id: text,
          url,
          title: text,
          content_text: text,
          date_published: text,
          authors: array(object({ name: text, url })),
          tags: array(text)
        },
        ['id', 'url', 'title', 'content_text', 'authors', 'tags']
      )
    )
  })
}
const header = parameter(
  'X-CSBuddy',
  { ...text, enum: ['connections'], default: 'connections' },
  'Required on every management request.',
  'connections',
  true,
  'header'
)
const key = parameter('id', id, 'Connection ID returned when saving.', undefined, true, 'path')
const oversized = { 413: empty('Body exceeds 64 KiB.') }
const errors = {
  400: content(
    'Invalid input or state. A missing or invalid X-CSBuddy header can return an empty body.',
    ref('Error')
  ),
  503: content('Connections service disabled or offline.', ref('Error'))
}
const limited = { 429: content('Rate limit reached. Wait before retrying.', ref('Error')) }
const missing = { 404: content('Unknown connection or invalid management key.', ref('Error')) }
const done = { type: 'object', maxProperties: 0 }
function body(schema: Schema, example?: unknown) {
  return { requestBody: { required: true, content: { 'application/json': { schema, example } } } }
}
function managed(
  operationId: string,
  summary: string,
  description: string,
  result: Schema,
  input?: Schema,
  example?: unknown
) {
  return {
    ...operation(tag, operationId, summary, result, [header, key], {
      description,
      errors: {
        ...errors,
        ...missing,
        ...(input ? oversized : {}),
        ...(['testConnection', 'updateConnection'].includes(operationId) ? limited : {})
      }
    }),
    security: [{ ConnectionKey: [] }],
    ...(input ? body(input, example) : {})
  }
}
const draft =
  'Use preview=start for a draft test. If the response contains draftId, repeat with preview=send, draftId and the six-digit draftCode within ten minutes. Omit preview to save. A verified draftId can be reused for the same destination.'
const example = { ...initial, name: 'My reading list', feedOnly: true }
const actions = [
  [
    'webhook-recovery',
    'configureWebhookRecovery',
    'Configure webhook recovery',
    'Off by default. Available only on verified webhooks without Telegram or a passkey.',
    object({ enabled: { type: 'boolean' } })
  ],
  [
    'verify',
    'verifyConnection',
    'Verify a pending destination',
    'Submit the six-digit code received at the webhook within ten minutes.',
    object({ code })
  ],
  [
    'pause',
    'pauseConnection',
    'Pause an active connection',
    'Stops delivery and pauses feed reads. Manual pauses expire after 90 days.'
  ],
  [
    'resume',
    'resumeConnection',
    'Resume a paused connection',
    'Restarts from the latest publication and resets failures.'
  ],
  [
    'rotate',
    'rotateConnectionKey',
    'Replace the management key',
    'Save the new token immediately. The previous key stops working.',
    done,
    object({ token })
  ],
  [
    'rotate-feed',
    'rotateConnectionFeed',
    'Create or replace a private feed URL',
    'Requires an active connection. Read the connection again to obtain feedToken. Previous links expire immediately.'
  ],
  [
    'disable-feed',
    'disableConnectionFeed',
    'Revoke private feed URLs',
    'Available on verified webhook connections. Delete a feed-only connection to revoke it.'
  ],
  [
    'test',
    'testConnection',
    'Queue a test delivery',
    'Requires an active webhook. Check the delivery history for the outcome.'
  ],
  [
    'retry',
    'retryConnectionDelivery',
    'Retry a failed delivery',
    'Use a failed delivery ID with a retained payload on an active connection.',
    object({ delivery: text })
  ]
] as const
export const connectionPaths = {
  [base]: {
    post: {
      ...operation(
        tag,
        'createConnection',
        'Create a webhook or personal feed',
        { oneOf: [ref('ConnectionCredentials'), ref('ConnectionPreview')] },
        [header],
        {
          description:
            'No account or OAuth required. Save id and token privately. A feedOnly connection is active immediately. Otherwise supply a public HTTPS url and verify the destination before delivery. ' +
            draft,
          errors: { ...errors, ...limited, ...oversized }
        }
      ),
      ...body(ref('ConnectionCreate'), example)
    }
  },
  [base + '/recover']: {
    post: {
      ...operation(
        tag,
        'recoverConnection',
        'Request or redeem webhook recovery',
        { oneOf: [object({ requested: { const: true } }), ref('ConnectionCredentials')] },
        [header],
        {
          description:
            'Send the complete URL first. Only opted-in active or paused webhooks receive a private code. Send the URL and code within ten minutes to replace the management key. The initial response does not reveal matches. Telegram and feed-only connections cannot use this flow.',
          errors: { ...errors, ...limited, ...oversized }
        }
      ),
      ...body(object({ url, code: { ...text, pattern: '^[a-f0-9]{32}$' } }, ['url']))
    }
  },
  [item]: {
    get: managed(
      'getConnection',
      'Read settings and delivery history',
      'Returns up to 30 deliveries and Unix timestamps in milliseconds. URL, headers and signing secret are blank. Keep feedToken private.',
      ref('ConnectionDetails')
    ),
    patch: managed(
      'updateConnection',
      'Update settings or preview edits',
      'Send the complete settings. Blank URL, headers and secret preserve existing values for an unchanged destination. Changing destination may require verification. Connection type cannot change. ' +
        draft,
      { oneOf: [object({ id }), ref('ConnectionPreview')] },
      ref('ConnectionWrite'),
      example
    ),
    delete: managed(
      'deleteConnection',
      'Delete a connection',
      'Permanently removes the connection, delivery history and private feed links.',
      done
    )
  },
  ...Object.fromEntries(
    actions.map(([action, name, summary, description, input = done, result = done]) => [
      item + '/' + action,
      { post: managed(name, summary, description, result, input, input === done ? {} : undefined) }
    ])
  ),
  [item + '/unsubscribe']: {
    post: {
      ...operation(
        tag,
        'unsubscribeConnection',
        'Stop delivery as a recipient',
        object({ stopped: { const: true } }),
        [header, key],
        {
          description:
            'Use the recipient token from the unsubscribe link. This stops delivery and schedules deletion.',
          errors: {
            ...errors,
            ...oversized,
            404: content('Invalid or expired recipient token.', ref('Error'))
          }
        }
      ),
      ...body(object({ token }))
    }
  },
  '/feeds/{filename}': {
    get: {
      tags: [tag],
      operationId: 'readPersonalFeed',
      summary: 'Read a private RSS, Atom or JSON Feed',
      description:
        'Append .xml, .atom or .json to feedToken. Anyone with this URL can read up to 50 matching posts. Keep the URL private. No management headers are needed.',
      parameters: [
        parameter(
          'filename',
          { ...text, pattern: '^[a-f0-9]{64}[.](xml|atom|json)$' },
          'Read-only token and extension.',
          undefined,
          true,
          'path'
        ),
        ifNoneMatch
      ],
      responses: {
        200: {
          description: 'Private feed in the requested format.',
          headers: { ETag: { schema: text } },
          content: {
            'application/rss+xml': { schema: text },
            'application/atom+xml': { schema: text },
            'application/feed+json': { schema: ref('PersonalFeed') }
          }
        },
        304: empty('Feed unchanged.'),
        404: empty('Unknown, disabled, unverified or revoked feed.'),
        429: {
          description: 'Read limit reached.',
          headers: { 'Retry-After': { schema: integer } }
        },
        503: {
          description: 'Paused feed or unavailable service.',
          headers: { 'Retry-After': { schema: integer } }
        }
      }
    }
  }
}
