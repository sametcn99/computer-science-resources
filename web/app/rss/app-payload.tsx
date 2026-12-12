import { useRef } from 'react'
import { Braces, ChevronDown, ExternalLink, SlidersHorizontal } from 'lucide-react'
import type { Config, Article } from '../../../shared/connections'
import {
  layouts,
  defaults,
  formatFor,
  articleFields,
  articleLines,
  notificationHeaders,
  payloadProblem,
  perArticle,
  tooLarge,
  type Payload
} from '../../../shared/payloads'

const colors: Record<string, string> = {
  Discord: 'bg-[#292a32] text-[#a8b8ff]',
  Slack: 'bg-[#331f36] text-[#ecb4eb]',
  Gotify: 'bg-[#1e3037] text-[#a9dfdf]',
  ntfy: 'bg-[#16312c] text-[#99e7cd]',
  n8n: 'bg-[#382325] text-[#ffae9e]',
  Make: 'bg-[#2d203d] text-[#d8b1ff]',
  Zapier: 'bg-[#38271d] text-[#ffbe8e]'
}
const workflowHelp: Record<string, string> = {
  n8n: 'Map the request body in your Webhook node. Use Text for raw data or Array for a list of records.',
  Make: 'Run the scenario once to map fields. Use an Iterator for a list, or Per article for separate requests.',
  Zapier:
    'Catch Hook runs once per object in a top-level array. Use Catch Raw Hook for unparsed text and headers.',
  Custom: 'Choose how your receiver reads each delivery.'
}
const fieldLabels: Record<string, string> = {
  sourceUrl: 'Source URL',
  publishedAt: 'Published',
  discoveredAt: 'Discovered',
  url: 'URL'
}
type Props = {
  c: Config
  patch: (change: Partial<Config>) => void
  output: string
  articles: Article[]
  sample: boolean
}
export function AppPayload({ c, patch, output, articles, sample }: Props) {
  const app = c.provider,
    p = c.payload
  const discord = app === 'Discord',
    slack = app === 'Slack',
    ntfy = app === 'ntfy',
    gotify = app === 'Gotify'
  const workflow = !!workflowHelp[app]
  const plain = p?.style === 'Text'
  const rich = discord || slack
  const customFormat = useRef(p ? (ntfy ? 'Text' : 'JSON') : c.format)
  function change(values: Partial<Payload>) {
    if (p) patch({ payload: { ...p, ...values } })
  }
  function toggle(key: keyof Payload, label: string) {
    return (
      <button
        type="button"
        className="justify-start! px-2! text-xs"
        aria-pressed={!!p?.[key]}
        onClick={() => change({ [key]: !p?.[key] })}
      >
        {label}
        <span className="ml-auto text-[11px] opacity-80">{p?.[key] ? 'On' : 'Off'}</span>
      </button>
    )
  }
  function field(key: keyof Payload, label: string, placeholder = '', maxLength = 1024) {
    return (
      <label>
        {label}
        <input
          maxLength={maxLength}
          value={String(p?.[key] ?? '')}
          placeholder={placeholder}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      </label>
    )
  }
  const problem = payloadProblem(c)
  const style = (
    <label>
      {app} {workflow ? 'request format' : 'message style'}
      <select
        value={p?.style ?? ''}
        onChange={(e) => {
          const style = e.target.value
          if (!p) customFormat.current = c.format
          patch(
            style
              ? {
                  payload: {
                    ...defaults,
                    root: app === 'n8n' || app === 'Custom' ? 'articles' : 'items',
                    ...p,
                    style
                  },
                  format: formatFor(app, style)
                }
              : { payload: undefined, format: customFormat.current }
          )
        }}
      >
        {layouts[app].map((v) => (
          <option key={v}>{v}</option>
        ))}
        <option value="">Custom template</option>
      </select>
    </label>
  )
  if (!p)
    return (
      <>
        {style}
        <small>
          Custom templates control the full body. Presets only use the supported Destination
          settings.
        </small>
      </>
    )
  const preview = perArticle(c) ? articles.slice(0, 1) : articles
  const parsed = c.format === 'JSON' && output.startsWith('{') ? JSON.parse(output) : {}
  const metadata = ntfy ? notificationHeaders(c, articles[0]) : undefined
  return (
    <>
      {style}
      {workflow && (
        <small>
          {workflowHelp[app]}{' '}
          {perArticle(c) &&
            'The preview shows the first request. Each article gets a separate delivery ID.'}
        </small>
      )}
      {workflow && !plain ? (
        <div className="grid gap-3">
          {p.style === 'Article list' && field('root', 'Article list key', 'items', 50)}
          <strong>Article fields</strong>
          <div className="grid grid-cols-2 gap-2">
            {articleFields
              .filter((k) => k !== 'opens' || c.mostRead)
              .map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={p.fields.includes(k)}
                  onClick={() =>
                    change({
                      fields: p.fields.includes(k)
                        ? p.fields.filter((v) => v !== k)
                        : [...p.fields, k]
                    })
                  }
                >
                  {fieldLabels[k] ?? k.charAt(0).toUpperCase() + k.slice(1)}
                </button>
              ))}
          </div>
          <small>
            Choose metadata in Destination. Keep event type enabled to distinguish articles from
            verification and recovery requests.
          </small>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 max-359:grid-cols-1">
            {toggle('summary', 'Summary')}
            {toggle('source', 'Source')}
            {toggle('topic', 'Topic')}
            {toggle('date', 'Date')}
            {rich && !plain && toggle('heading', 'Heading')}
            {slack && !plain && toggle('divider', 'Dividers')}
            {discord && toggle('silent', 'Silent delivery')}
            {discord && toggle('tts', 'Text to speech')}
            {discord && plain && toggle('suppress', 'Hide embeds')}
            {(gotify || ntfy) && toggle('click', 'Tap to open')}
            {(ntfy || discord || (slack && !plain)) && toggle('button', 'Article button')}
            {ntfy && toggle('sourceButton', 'Source button')}
            {ntfy && (p.button || p.sourceButton) && toggle('clear', 'Clear on tap')}
          </div>
          {p.button &&
            (ntfy || discord || (slack && !plain)) &&
            field('label', 'Button label', 'Read article', 60)}
          {discord && !plain && (
            <label>
              Embed color
              <input
                type="color"
                className="w-full h-10 cursor-pointer p-1!"
                value={p.color}
                onChange={(e) => change({ color: e.target.value })}
              />
            </label>
          )}
          {((rich && !plain) || gotify || ntfy) && (
            <details>
              <summary>
                <SlidersHorizontal size={16} />
                {ntfy
                  ? 'Notification options'
                  : gotify
                    ? 'Notification image'
                    : 'More appearance options'}
                <ChevronDown size={15} className="ml-auto" />
              </summary>
              <div className="mt-3 grid gap-3">
                {rich && field('footer', 'Footer', 'Optional context', 200)}
                {discord && field('thumbnail', 'Thumbnail URL', 'https://…')}
                {(discord || slack || gotify) &&
                  field('image', gotify ? 'Large image URL' : 'Embed image URL', 'https://…')}
                {ntfy && (
                  <>
                    {field('title', 'Notification title', '{{title}} or connection name', 150)}
                    {field('icon', 'Icon URL', 'https://…')}
                    {field('attach', 'Attachment URL', 'https://…')}
                    {field('sequence', 'Sequence ID', 'Reuse an ID to update a notification', 64)}
                    <label>
                      Server delay
                      <select value={p.delay} onChange={(e) => change({ delay: e.target.value })}>
                        {['', '5m', '15m', '30m', '1h', '3h', '6h', '12h'].map((d) => (
                          <option key={d} value={d}>
                            {d || 'None'}
                          </option>
                        ))}
                      </select>
                    </label>
                    {toggle('cache', 'Server cache')}
                    {toggle('firebase', 'Firebase delivery')}
                  </>
                )}
              </div>
            </details>
          )}
          {discord && (
            <details>
              <summary>
                Poll
                <ChevronDown className="ml-auto" size={15} />
              </summary>
              <div className="grid gap-3 mt-3">
                {field('poll', 'Question', 'Leave empty to disable · supports {{title}}', 300)}
                {p.poll && (
                  <>
                    <label>
                      Answers · one per line
                      <textarea
                        rows={4}
                        maxLength={560}
                        value={p.answers}
                        onChange={(e) => change({ answers: e.target.value })}
                      />
                    </label>
                    <label>
                      Duration in hours
                      <select
                        value={p.duration}
                        onChange={(e) => change({ duration: Number(e.target.value) })}
                      >
                        {[1, 4, 8, 12, 24, 48, 72, 168, 336, 768].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    {toggle('multiple', 'Multiple answers')}
                    <small>
                      Every delivery creates a poll, including each part of a split digest.
                    </small>
                  </>
                )}
              </div>
            </details>
          )}
          {gotify && (
            <details>
              <summary>
                HTTP action
                <ChevronDown className="ml-auto" size={15} />
              </summary>
              <div className="grid gap-3 mt-3">
                {field('actionUrl', 'POST URL', 'https://…')}
                {p.actionUrl && field('actionLabel', 'Action label', 'Acknowledge', 60)}
                <small>
                  Supported Gotify clients send an empty POST when a reader clicks. Use a public,
                  non-sensitive URL without tokens. The web client requires CORS.
                </small>
              </div>
            </details>
          )}
          {discord && (
            <small>
              Mentions are disabled. Link buttons appear on single posts. Choose an existing thread
              or a new forum post in Destination.
            </small>
          )}
          {slack && !plain && (
            <small>
              Slack URL buttons can send interaction events to your app. Turn buttons off to use
              title links alone.
            </small>
          )}
          {(gotify || ntfy) && (
            <small>
              Tap to open uses the first article. Available features depend on your client and
              server.
            </small>
          )}
        </>
      )}
      {problem ? (
        <small role="alert">{problem}</small>
      ) : (
        <>
          <div className={'min-w-0 rounded-xl p-3 grid gap-2 ' + (colors[app] ?? 'bg-(--slate-3)')}>
            <strong className="flex items-center gap-2 text-xs">
              <Braces size={15} />
              {app} · {sample ? 'Sample' : 'Live'} preview
            </strong>
            {workflow ? (
              <>
                <span className="text-xs font-mono">
                  {c.method} · {c.format} · {p.style}
                </span>
                <pre className="m-0 text-xs text-(--slate-12) max-h-72 overflow-auto whitespace-pre-wrap wrap-anywhere">
                  {output}
                </pre>
              </>
            ) : (
              <>
                <div className="grid gap-2 max-h-72 overflow-auto">
                  {discord && (
                    <strong className="text-white">
                      {parsed.username || 'Webhook'}{' '}
                      <span className="text-[10px] rounded bg-[#5865f2] px-1">APP</span>
                    </strong>
                  )}
                  {rich && !plain && p.heading && <strong className="text-white">{c.name}</strong>}
                  {(ntfy || gotify) && (
                    <strong className="text-white">
                      {parsed.title || metadata?.['X-Title'] || c.name} · Priority{' '}
                      {parsed.priority ?? c.ntfyPriority}
                    </strong>
                  )}
                  {ntfy && c.ntfyTags && <span>{c.ntfyTags}</span>}
                  {preview.map((a, i) => (
                    <div
                      key={a.url}
                      className={
                        'grid gap-1 text-sm wrap-anywhere ' +
                        (discord && !plain
                          ? 'rounded bg-black/20 p-3 border-0 border-l-4 border-solid '
                          : slack && i && p.divider && !plain
                            ? 'pt-3 border-0 border-t border-solid border-white/20'
                            : '')
                      }
                      style={discord && !plain ? { borderColor: p.color } : undefined}
                    >
                      <strong>{a.title}</strong>
                      <span className="text-xs text-white/70">{articleLines(a, p)}</span>
                      {p.summary && (
                        <span className="text-white/90 text-[13px]">{a.summary.slice(0, 300)}</span>
                      )}
                      {(plain || ((ntfy || gotify) && p.style !== 'Markdown')) && (
                        <span className="text-xs">{a.url}</span>
                      )}
                      {p.button &&
                        ((slack && !plain) ||
                          (discord && parsed.components) ||
                          (ntfy && i === 0)) && (
                          <span className="flex gap-1 items-center rounded-md bg-white/10 px-3 py-1.5 w-fit">
                            {p.label}
                            <ExternalLink size={13} />
                          </span>
                        )}
                    </div>
                  ))}
                  {discord && parsed.poll && (
                    <div className="grid gap-1 border-t border-white/20 pt-2">
                      <strong>{parsed.poll.question.text}</strong>
                      {p.answers.split('\n').map((answer, i) => (
                        <span key={String(i) + answer} className="bg-white/10 rounded px-3 py-1">
                          {answer}
                        </span>
                      ))}
                    </div>
                  )}
                  {gotify && p.actionUrl && <span className="text-xs">{p.actionLabel} · POST</span>}
                  {ntfy && p.sourceButton && <span className="text-xs">Source feed ↗</span>}
                  {rich && !plain && p.footer && (
                    <span className="text-xs text-white/70">{p.footer}</span>
                  )}
                </div>
                <small>Approximate layout · Media stays unloaded in the preview.</small>
              </>
            )}
          </div>
          {tooLarge(c, output) && (
            <small>
              Large digests split into smaller requests. An oversized single article records 413.
            </small>
          )}
          {metadata && (
            <details>
              <summary>
                Notification headers
                <ChevronDown className="ml-auto" size={15} />
              </summary>
              <pre className="text-xs whitespace-pre-wrap wrap-anywhere">
                {JSON.stringify(metadata, null, 2)}
              </pre>
            </details>
          )}
        </>
      )}
    </>
  )
}
