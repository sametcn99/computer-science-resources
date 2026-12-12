import { brandText } from '../wordmark'
import { payloadProblem } from '../../../shared/payloads'
import type { Config } from '../../../shared/connections'

import { auth, type Setup } from '../../../shared/destinations'
const help = {
  Custom: [
    'Webhook URL',
    'Use your own HTTPS receiver. Configure the method, signature and headers below.'
  ],
  Discord: [
    'Discord webhook URL',
    'Copy the channel webhook from Server Settings → Integrations → Webhooks. Mentions are disabled by default.'
  ],
  Slack: [
    'Slack incoming webhook URL',
    'Use the Incoming Webhook for the intended Slack channel. The webhook determines the channel and sender.'
  ],
  n8n: [
    'Production webhook URL',
    'Publish a workflow with a POST Webhook node. Use its production URL and read the code in the execution body.'
  ],
  Make: [
    'Custom webhook URL',
    'Create a Webhooks → Custom webhook trigger. Run once to capture the verification code.'
  ],
  Zapier: [
    'Catch Hook URL',
    'Use Webhooks by Zapier → Catch Hook. Test the trigger for the code, then send a test article to map fields.'
  ],
  Gotify: [
    'Gotify server URL',
    'Enter the server base URL. CSBuddy adds /message. Create a token under Apps in Gotify.'
  ],
  ntfy: [
    'ntfy server URL',
    'Subscribe to this topic before verification. Use a private, access-controlled topic.'
  ]
}
export function DestinationSettings({
  c,
  patch,
  setup,
  update,
  keep,
  error
}: {
  c: Config
  patch: (v: Partial<Config>) => void
  setup: Setup
  update: (v: Setup) => void
  keep: boolean
  error: string
}) {
  const p = c.provider
  if (p === 'Telegram') return null
  const [label, hint] = help[p]
  const server = p === 'Gotify' || p === 'ntfy'
  const credential =
    p === 'n8n' && setup.authentication === 'Basic'
      ? 'Password'
      : p === 'n8n' && setup.authentication === 'Header'
        ? 'Header value'
        : Object.hasOwn(auth, p)
          ? auth[p as keyof typeof auth][0]
          : null
  let body: Record<string, unknown> | undefined
  if (c.format === 'JSON' || c.payload) {
    try {
      const value = JSON.parse(c.template)
      if (value && typeof value === 'object' && !Array.isArray(value)) body = value
    } catch {
      /* The payload editor reports invalid JSON. */
    }
  }
  const set = (changes: Record<string, unknown>) =>
    patch({ template: JSON.stringify({ ...body, ...changes }, null, 2) })
  function text(key: string, label: string, placeholder: string) {
    return (
      <label>
        {label}
        <input
          autoComplete="off"
          placeholder={placeholder}
          value={String(body?.[key] ?? '')}
          onChange={(e) => set({ [key]: e.target.value || undefined })}
        />
      </label>
    )
  }
  function toggle(
    key: string,
    label: string,
    enabled: boolean,
    value: unknown,
    off: unknown = undefined
  ) {
    return (
      <button
        type="button"
        aria-pressed={enabled}
        onClick={() => set({ [key]: enabled ? off : value })}
      >
        {label} · {enabled ? 'On' : 'Off'}
      </button>
    )
  }
  return (
    <>
      <label>
        {label}
        <input
          type={server || p === 'Custom' ? 'url' : 'password'}
          autoComplete="off"
          placeholder={
            keep
              ? 'Leave empty to keep current endpoint'
              : p === 'ntfy'
                ? 'https://ntfy.sh'
                : 'https://…'
          }
          value={server ? setup.server : c.url}
          onChange={(e) =>
            server
              ? update({ ...setup, server: e.target.value.trim() })
              : patch({ url: e.target.value.trim() })
          }
        />
      </label>
      <small>{brandText(hint)}</small>
      {(p === 'Discord' || p === 'Slack') && (
        <>
          <label>
            {p === 'Discord' ? 'Discord thread ID' : 'Slack thread timestamp'}
            <input
              placeholder={
                p === 'Discord' ? 'Optional · existing thread' : 'Optional · 1700000000.000001'
              }
              value={c.thread ?? ''}
              onChange={(e) => patch({ thread: e.target.value.trim(), forum: '', tags: '' })}
            />
          </label>
          {p === 'Discord' && !c.thread && (
            <details>
              <summary>Forum or media channel</summary>
              <label>
                New post name
                <input
                  maxLength={100}
                  placeholder="Optional · {{title}}"
                  value={c.forum ?? ''}
                  onChange={(e) =>
                    patch({ forum: e.target.value, tags: e.target.value ? c.tags : '' })
                  }
                />
              </label>
              {c.forum && (
                <>
                  <label>
                    Forum tag IDs
                    <input
                      placeholder="Comma-separated IDs"
                      value={c.tags ?? ''}
                      onChange={(e) => patch({ tags: e.target.value })}
                    />
                  </label>
                  <small>
                    Each delivery, including verification, creates a new thread. Use only a private
                    forum.
                  </small>
                </>
              )}
            </details>
          )}
          {payloadProblem({ ...c, payload: undefined }) && (
            <small role="alert">{payloadProblem({ ...c, payload: undefined })}</small>
          )}
        </>
      )}
      {p === 'ntfy' && (
        <label>
          Topic
          <input
            type="password"
            autoComplete="off"
            placeholder={
              keep ? 'Leave both fields empty to keep current topic' : 'my-private-topic'
            }
            value={setup.topic}
            onChange={(e) => update({ ...setup, topic: e.target.value.trim() })}
          />
        </label>
      )}
      {p === 'n8n' && (
        <>
          <label>
            Webhook authentication
            <select
              value={setup.authentication}
              onChange={(e) =>
                update({
                  ...setup,
                  authentication: e.target.value,
                  credential: '',
                  username: '',
                  headerName: ''
                })
              }
            >
              <option value="Bearer">Optional bearer token or signed JWT</option>
              <option>Basic</option>
              <option>Header</option>
            </select>
          </label>
          {setup.authentication === 'Basic' && (
            <label>
              Username
              <input
                autoComplete="off"
                maxLength={200}
                value={setup.username}
                onChange={(e) => update({ ...setup, username: e.target.value })}
              />
            </label>
          )}
          {setup.authentication === 'Header' && (
            <label>
              Header name
              <input
                placeholder="X-Webhook-Key"
                value={setup.headerName}
                onChange={(e) => update({ ...setup, headerName: e.target.value.trim() })}
              />
            </label>
          )}
        </>
      )}
      {credential && (
        <label>
          {credential}
          <input
            type="password"
            autoComplete="off"
            placeholder={
              keep ? 'Leave empty to keep stored headers' : p === 'Gotify' ? 'Required' : 'Optional'
            }
            maxLength={3500}
            value={setup.credential}
            onChange={(e) =>
              update({
                ...setup,
                credential:
                  setup.authentication === 'Basic' ? e.target.value : e.target.value.trim()
              })
            }
          />
        </label>
      )}
      {credential && keep && (
        <small>
          When replacing a token or editing advanced headers, enter the full set of headers and
          credentials together.
        </small>
      )}
      {error && <small role="alert">{error}</small>}
      {p === 'ntfy' && (
        <>
          <label>
            Notification priority
            <select
              value={c.ntfyPriority || 3}
              onChange={(e) => patch({ ntfyPriority: +e.target.value })}
            >
              {['Min', 'Low', 'Default', 'High', 'Urgent'].map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tags
            <input
              placeholder="newspaper, computer"
              value={c.ntfyTags ?? ''}
              onChange={(e) => patch({ ntfyTags: e.target.value })}
            />
          </label>
        </>
      )}
      {body && p === 'Discord' && (
        <>
          {text('username', 'Sender name', 'Channel default')}
          {text('avatar_url', 'Avatar URL', 'https://…')}
        </>
      )}
      {body && p === 'Slack' && (
        <>
          {toggle('unfurl_links', 'Link previews', body.unfurl_links !== false, true, false)}
          {toggle('unfurl_media', 'Media previews', body.unfurl_media !== false, true, false)}
        </>
      )}
      {body && p === 'Gotify' && (
        <>
          {text('title', 'Notification title', '{{connectionName}}')}
          <label>
            Message priority
            <input
              type="number"
              min="0"
              max="10"
              value={Number(body.priority ?? 5)}
              onChange={(e) => set({ priority: +e.target.value })}
            />
          </label>
        </>
      )}
      {body && ['n8n', 'Make', 'Zapier'].includes(p) && (
        <>
          {toggle('count', 'Article count', Object.hasOwn(body, 'count'), '{{count}}')}
          {toggle(
            'connection',
            'Connection name',
            Object.hasOwn(body, 'connection'),
            '{{connectionName}}'
          )}
          {toggle('first', 'First article fields', Object.hasOwn(body, 'first'), {
            title: '{{title}}',
            url: '{{url}}',
            source: '{{source}}'
          })}
          {toggle('timestamp', 'Timestamp', Object.hasOwn(body, 'timestamp'), '{{timestamp}}')}
          {toggle('event', 'Event type', Object.hasOwn(body, 'event'), '{{event}}')}
          {toggle('deliveryId', 'Delivery ID', Object.hasOwn(body, 'deliveryId'), '{{deliveryId}}')}
          <small>
            Filter out verification and recovery events in your workflow. Review the article fields
            in Payload.
          </small>
        </>
      )}
    </>
  )
}
