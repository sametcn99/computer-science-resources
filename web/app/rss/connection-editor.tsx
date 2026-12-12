import { Wordmark } from '../wordmark'
import { AppPayload } from './app-payload'
import { preset, perArticle, payloadProblem } from '../../../shared/payloads'
import { telegramDefaults, validThread, type TelegramSettings } from '../../../shared/telegram'
import { TelegramGuide, TelegramMessage } from './telegram-settings'
import { DestinationSettings } from './destination-settings'
import { destination, emptySetup } from '../../../shared/destinations'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  SlidersHorizontal,
  ExternalLink,
  Monitor,
  Rss,
  Webhook,
  MessagesSquare,
  Hash,
  Workflow,
  Blocks,
  Zap,
  Bell,
  Send,
  Radio,
  Braces
} from 'lucide-react'
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react'
import {
  telegramToken,
  telegramChat,
  templates,
  templateFor,
  initial,
  matches,
  render,
  sampleFor,
  type Config,
  type Provider
} from '../../../shared/connections'
import type { Post } from '../../../shared/rss/posts'
import { connectionSelection, presets, type Filters } from './filters'
import { useReader } from './state'
export type Props = {
  filters: Filters
  topics: string[]
  sources: [string, string][]
  posts: Post[]
  loadRanking?: (period: '24h' | '7d', signal: AbortSignal) => Promise<Post[]>
  demo: boolean
  onSources: () => void
}
export const providers = {
  Custom: Webhook,
  Discord: MessagesSquare,
  Telegram: Send,
  Slack: Hash,
  n8n: Workflow,
  Make: Blocks,
  Zapier: Zap,
  Gotify: Bell,
  ntfy: Radio
}
const demoUrl = 'http://127.0.0.1:4319/inbox'
async function publicRanking(period: '24h' | '7d', signal: AbortSignal): Promise<Post[]> {
  const response = await fetch('/rss/most-read.json?window=' + period, {
    signal,
    credentials: 'omit'
  })
  if (!response.ok) throw Error('Ranking unavailable')
  return (await response.json()).rows
}
function snapshot(config: Config) {
  return JSON.stringify({ thread: '', forum: '', tags: '', ...config })
}
export function Editor({
  ref,
  filters,
  topics,
  sources,
  posts,
  loadRanking = publicRanking,
  demo,
  existing,
  duplicate,
  save,
  previewDraft,
  cancel
}: Props & {
  ref: Ref<() => boolean>
  existing?: Config
  duplicate?: Config
  save: (c: Config, draftId?: string) => void
  previewDraft?: (
    c: Config,
    preview: 'start' | 'send',
    draftId: string,
    draftCode: string
  ) => Promise<{ draftId?: string; code?: number }>
  cancel: () => void
}) {
  const [c, set] = useState<Config>(
    () =>
      existing ??
      duplicate ?? {
        ...initial,
        ...connectionSelection(filters),
        schedule: filters.tab === 'Most Read' ? 'Daily' : initial.schedule,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
      }
  )
  const views = [...presets, ...useReader((s) => s.savedViews)]
  const patch = (values: Partial<Config>) => set((prev) => ({ ...prev, ...values }))
  function selectArticles(values: Pick<Config, 'mostRead'> & Partial<Config>) {
    const suggestDaily = values.mostRead && !c.mostRead && c.schedule === 'Instant' && !existing
    patch(suggestDaily ? { ...values, schedule: 'Daily' } : values)
  }
  const [step, setStep] = useState(0)
  const templateInput = useRef<HTMLTextAreaElement>(null)
  const navigation = useRef<HTMLDivElement>(null)
  function navigate(index: number) {
    setStep(index)
    const container = navigation.current?.closest('fieldset')
    if (container) container.scrollTop = 0
    navigation.current?.querySelectorAll('button')[index]?.focus({ preventScroll: true })
  }
  function insertVariable(name: string) {
    const element = templateInput.current
    if (!element) return
    element.setRangeText('{{' + name + '}}', element.selectionStart, element.selectionEnd, 'end')
    patch({ template: element.value })
    element.focus()
  }
  const steps = c.feedOnly
    ? ['Destination', 'Filters']
    : ['Destination', 'Filters', 'Delivery', 'Payload']
  const lastStep = steps.length - 1
  const telegram = !c.feedOnly && c.provider === 'Telegram'
  const settings: TelegramSettings = c.telegram ?? { ...telegramDefaults, layout: 'Custom JSON' }
  const updateTelegram = (change: Partial<TelegramSettings>) =>
    patch({ telegram: { ...settings, ...change } })
  const managed = telegram ? settings.layout !== 'Custom JSON' : !!c.payload
  const [botToken, setBotToken] = useState('')
  const [setup, setSetup] = useState(emptySetup)
  const [original] = useState(() => snapshot(c))
  useImperativeHandle(
    ref,
    () => () =>
      !!botToken || JSON.stringify(setup) !== JSON.stringify(emptySetup) || snapshot(c) !== original
  )
  const keepEndpoint = existing?.provider === c.provider
  const target = destination(c, setup, keepEndpoint)
  const missingDestination =
    !c.name.trim() ||
    (!c.feedOnly &&
      (telegram
        ? !validThread(settings.thread) ||
          (!(keepEndpoint && !botToken && !c.telegramChatId) &&
            !telegramChat.test(c.telegramChatId)) ||
          (botToken ? !telegramToken.test(botToken) : !keepEndpoint)
        : target.missing || !!payloadProblem({ ...c, payload: undefined })))
  function field(key: keyof Config, label: string, type = 'text', placeholder = '') {
    return (
      <label>
        {label}
        <input
          type={type}
          min={key === 'limit' ? 1 : undefined}
          max={key === 'limit' ? 50 : undefined}
          placeholder={placeholder}
          autoComplete="off"
          value={String(c[key] ?? '')}
          onChange={(e) =>
            patch({ [key]: type === 'number' ? Number(e.target.value) : e.target.value })
          }
        />
      </label>
    )
  }
  function select(key: keyof Config, label: string, options: string[]) {
    return (
      <label>
        {label}
        <select value={String(c[key] ?? '')} onChange={(e) => patch({ [key]: e.target.value })}>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    )
  }
  function multi(
    key: 'topics' | 'sources' | 'excludedSources',
    label: string,
    options: [string, string][]
  ) {
    const names = new Map(options)
    return (
      <div>
        <label>
          {label}
          <select value="" onChange={(e) => patch({ [key]: [...c[key], e.target.value] })}>
            <option value="">Choose {label.toLowerCase()}…</option>
            {options
              .filter(([v]) => !c[key].includes(v))
              .map(([v, name]) => (
                <option key={v} value={v}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <div className="mt-1 flex flex-wrap gap-1">
          {c[key].map((v) => (
            <button
              type="button"
              key={v}
              onClick={() => patch({ [key]: c[key].filter((k) => k !== v) })}
            >
              {names.get(v) || v} ×
            </button>
          ))}
        </div>
      </div>
    )
  }
  const [ranking, setRanking] = useState<{ period: string; rows: Post[]; failed?: boolean }>()
  const period = c.mostRead
  useEffect(() => {
    if (!period) return
    const controller = new AbortController()
    loadRanking(period, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setRanking({ period, rows })
      })
      .catch(() => {
        if (!controller.signal.aborted) setRanking({ period, rows: [], failed: true })
      })
    return () => controller.abort()
  }, [period, loadRanking])
  const ranked = ranking?.period === period ? ranking : undefined
  const candidates = period ? (ranked?.rows ?? []) : posts
  const filtered = candidates.filter((post) => matches(c, post))
  const preview = (filtered.length ? filtered : [sampleFor(c)])
    .slice(0, c.schedule === 'Instant' || perArticle(c) ? 1 : c.limit)
    .map((p) => ({ ...p, discoveredAt: new Date().toISOString() }))
  let output = ''
  let valid = !payloadProblem(c)
  try {
    output = render(c, preview, 'preview', 'rss.test', new Date().toISOString())
    if (c.format === 'JSON') output = JSON.stringify(JSON.parse(output), null, 2)
  } catch {
    output = telegram
      ? 'Check the JSON text field and set the topic ID in Destination.'
      : 'Check your template and variables.'
    valid = false
  }
  const draft: Config = {
    ...c,
    forum: c.feedOnly ? undefined : c.forum,
    tags: c.feedOnly ? undefined : c.tags,
    thread: c.feedOnly ? undefined : c.thread,
    payload: c.feedOnly ? undefined : c.payload,
    template: managed && !c.template.trim() ? templateFor(c.provider) : c.template,
    headers: c.feedOnly ? '' : target.headers,
    telegramChatId: telegram ? c.telegramChatId : '',
    telegram: telegram ? c.telegram : undefined,
    url: c.feedOnly
      ? ''
      : telegram
        ? botToken
          ? 'https://api.telegram.org/bot' + botToken + '/sendMessage'
          : ''
        : target.url
  }
  const routing = JSON.stringify([
    draft.provider,
    draft.url,
    draft.headers,
    draft.method,
    draft.thread,
    draft.forum,
    draft.tags,
    draft.telegramChatId,
    draft.telegram?.thread
  ])
  const emptyTest = { routing, verified: false, id: '', code: '', message: '', pending: false }
  const [resultState, setTest] = useState(emptyTest)
  const test = resultState.routing === routing ? resultState : emptyTest
  async function sendDraft(start = false) {
    if (!previewDraft || test.pending) return
    setTest({ ...test, pending: true, message: 'Sending…' })
    try {
      const result = await previewDraft(
        draft,
        start || !test.id ? 'start' : 'send',
        start ? '' : test.id,
        test.code
      )
      setTest({
        routing,
        verified: !result.draftId,
        id: result.draftId ?? test.id,
        code: '',
        pending: false,
        message: result.draftId
          ? 'Check your destination for a six-digit code. Enter it within 10 minutes.'
          : 'Test delivered · HTTP ' + result.code + '. Save to apply these settings.'
      })
    } catch (e) {
      setTest({ ...test, pending: false, message: e instanceof Error ? e.message : 'Test failed.' })
    }
  }
  return (
    <form
      className="grid gap-4 min-w-0"
      onSubmit={(e) => {
        e.preventDefault()
        if (test.pending) return
        if (step < lastStep) navigate(step + 1)
        else if (!missingDestination && (c.feedOnly || valid)) save(draft, test.id)
      }}
    >
      <div
        ref={navigation}
        className="grid grid-flow-col auto-cols-fr gap-1 p-1 rounded-xl bg-(--slate-1) [border:1px_solid_var(--slate-5)]"
      >
        {steps.map((label, i) => (
          <button
            type="button"
            key={label}
            aria-current={step === i ? 'step' : undefined}
            aria-pressed={step === i}
            className="px-0! text-xs max-359:text-[11px] [&[aria-pressed=false]]:bg-transparent! [&[aria-pressed=false]]:border-transparent! [&[aria-pressed=false]]:hover:bg-(--slate-4)!"
            onClick={() => navigate(i)}
          >
            {i < step && (
              <Check aria-hidden="true" className="max-480:hidden text-(--mint-11)" size={13} />
            )}
            {label}
          </button>
        ))}
      </div>
      <div
        key={step}
        className="grid min-w-0 gap-4 [--panel-offset-y:8px] [--panel-offset-x:0px] [--panel-start-opacity:0] motion-safe:animate-panel-enter"
      >
        {step === 0 && (
          <>
            {field('name', 'Connection name', 'text', 'Engineering news')}
            {!existing && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={!c.feedOnly}
                  onClick={() => patch({ feedOnly: false })}
                >
                  <Webhook size={16} />
                  Webhook
                </button>
                <button
                  type="button"
                  aria-pressed={c.feedOnly}
                  onClick={() => patch({ feedOnly: true })}
                >
                  <Rss size={16} />
                  Personal feed
                </button>
              </div>
            )}
            {c.feedOnly ? (
              <small>
                Copy a read-only RSS, Atom or JSON Feed URL after saving. Your reader decides when
                to refresh. Keep your recovery backup offline.
              </small>
            ) : (
              <>
                <div className="grid gap-2">
                  <span className="font-medium">Destination app</span>
                  <div className="grid grid-cols-3 gap-2">
                    {Object.keys(templates).map((name) => {
                      const Icon = providers[name as Provider]
                      return (
                        <button
                          type="button"
                          key={name}
                          aria-pressed={c.provider === name}
                          className="relative flex-col min-h-[70px]! text-xs px-1! hover:border-(--slate-8)!"
                          onClick={() => {
                            const provider = name as Provider
                            if (provider === c.provider) return
                            setSetup(emptySetup)
                            setBotToken('')
                            patch({
                              provider,
                              forum: '',
                              tags: '',
                              thread: '',
                              payload: preset(provider),
                              method: 'POST',
                              url: '',
                              headers: '',
                              secret: '',
                              telegramChatId: '',
                              telegram: provider === 'Telegram' ? telegramDefaults : undefined,
                              ntfyPriority: 3,
                              ntfyTags: '',
                              template: provider === 'ntfy' ? '{{message}}' : templateFor(provider),
                              format: provider === 'ntfy' ? 'Text' : 'JSON'
                            })
                          }}
                        >
                          <Icon size={19} />
                          {name}
                          {c.provider === name && (
                            <Check
                              size={13}
                              className="absolute right-1.5 top-1.5 text-(--mint-11)"
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {telegram ? (
                  <>
                    <label>
                      Bot token
                      <input
                        type="password"
                        autoComplete="off"
                        value={botToken}
                        placeholder={
                          keepEndpoint ? 'Leave empty to keep current bot' : 'Token from @BotFather'
                        }
                        onChange={(e) => setBotToken(e.target.value.trim())}
                      />
                    </label>
                    {field(
                      'telegramChatId',
                      'Chat ID or channel username',
                      'text',
                      '-1001234567890 or @channel'
                    )}
                    <label>
                      Forum topic ID (optional)
                      <input
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="Leave empty for the main chat"
                        value={settings.thread}
                        onChange={(e) => updateTelegram({ thread: e.target.value.trim() })}
                      />
                    </label>
                    {!validThread(settings.thread) && (
                      <small role="alert">Enter a positive numeric topic ID.</small>
                    )}
                    <TelegramGuide />
                  </>
                ) : (
                  <DestinationSettings
                    c={c}
                    patch={patch}
                    keep={keepEndpoint}
                    setup={setup}
                    update={setSetup}
                    error={target.error}
                  />
                )}
                {demo && !telegram && (
                  <div className="flex items-center gap-3 flex-wrap justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setSetup(emptySetup)
                        patch({
                          url: demoUrl,
                          name: c.name || 'Local RSS',
                          headers: '',
                          secret: ''
                        })
                      }}
                    >
                      <Monitor size={15} />
                      Use local receiver
                    </button>
                    <a
                      className="inline-flex items-center gap-1 text-(--mint-11) hover:underline"
                      href={demoUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open inbox <ExternalLink size={13} />
                    </a>
                  </div>
                )}
                <small>
                  We’ll send a six-digit code to verify the destination.{' '}
                  {existing &&
                    'Changing the destination clears its queue and history. Re-enter secrets for a new URL.'}
                </small>
                <details>
                  <summary>
                    <SlidersHorizontal size={15} />
                    Advanced HTTP settings
                    <ChevronDown size={15} className="ml-auto motion-safe:transition" />
                  </summary>
                  <div className="grid gap-3 mt-3">
                    {!telegram && select('method', 'Method', ['POST', 'PUT', 'PATCH'])}
                    {field(
                      'headers',
                      'Headers as JSON',
                      'password',
                      '{"Authorization":"Bearer …"}'
                    )}
                    {field('secret', 'HMAC signing secret', 'password')}
                    {field('timeout', 'Timeout in seconds (3–15)', 'number')}
                  </div>
                </details>
              </>
            )}
          </>
        )}
        {step === 1 && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => selectArticles(connectionSelection(filters))}>
                Use current filters
              </button>
              <select
                aria-label="Saved views"
                value=""
                onChange={(e) => {
                  const v = views.find((v) => v.id === e.target.value)
                  if (v) selectArticles(connectionSelection(v.filters))
                }}
              >
                <option value="">From a view…</option>
                {views.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <label>
              Article selection
              <select
                value={c.mostRead || ''}
                onChange={(e) => {
                  const mostRead = e.target.value as Config['mostRead']
                  selectArticles({ mostRead })
                }}
              >
                <option value="">New articles</option>
                <option value="24h">Most Read · Last 24 hours</option>
                <option value="7d">Most Read · Last 7 days</option>
              </select>
            </label>
            {period ? (
              <>
                {field('limit', 'Top articles (1–50)', 'number')}
                <small>
                  Ranked by CSBuddy opens during this period. Filters apply before the limit.
                  Maximum age limits publication dates separately.
                </small>
              </>
            ) : (
              <small>
                Read status and bookmarks stay in this browser. Empty filters include all new
                articles.
              </small>
            )}
            {multi(
              'topics',
              'Topics',
              topics.map((v) => [v, v])
            )}
            {multi('sources', 'Sources', sources)}
            {multi('excludedSources', 'Excluded sources', sources)}
            {field('query', 'Search words')}
            {field('include', 'Include keywords or phrases', 'text', 'rust, go, machine learning')}
            {field('exclude', 'Exclude keywords or phrases', 'text', 'hiring, sponsored')}
            <label className="flex! items-center [&_input]:accent-(--mint-9)">
              <input
                type="checkbox"
                checked={c.all}
                onChange={(e) => patch({ all: e.target.checked })}
              />
              Require all included phrases
            </label>
            <div className="flex flex-wrap gap-2">
              {initial.fields.map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={c.fields.includes(k)}
                  onClick={() =>
                    patch({
                      fields: c.fields.includes(k)
                        ? c.fields.filter((f) => f !== k)
                        : [...c.fields, k]
                    })
                  }
                >
                  {k}
                </button>
              ))}
            </div>
            {field('hours', 'Maximum age in hours (0–720, 0 for any age)', 'number')}
            <small role="status">
              {period && !ranked
                ? 'Loading Most Read…'
                : period && ranked?.failed
                  ? 'Most Read preview unavailable.'
                  : filtered.length +
                    ' of ' +
                    candidates.length +
                    (period ? ' sampled Most Read articles match' : ' loaded articles match')}
            </small>
          </>
        )}
        {step === 2 && (
          <>
            {select('schedule', 'Send', [
              'Instant',
              '15 minutes',
              'Hourly',
              '6 hours',
              'Daily',
              'Weekly',
              'Custom'
            ])}
            {c.schedule === 'Custom' &&
              field('interval', 'Interval in minutes (1–10080)', 'number')}
            {c.schedule === 'Weekly' && (
              <label>
                Day
                <select value={c.weekday} onChange={(e) => patch({ weekday: +e.target.value })}>
                  {[
                    'Sunday',
                    'Monday',
                    'Tuesday',
                    'Wednesday',
                    'Thursday',
                    'Friday',
                    'Saturday'
                  ].map((v, i) => (
                    <option key={v} value={i}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {['Daily', 'Weekly'].includes(c.schedule) && field('time', 'Delivery time', 'time')}
            {!period &&
              c.schedule !== 'Instant' &&
              field('limit', 'Articles per request (1–50)', 'number')}
            {field('timezone', 'Time zone')}
            <div className="grid grid-cols-2 gap-3">
              {field('quietStart', 'Quiet hours from', 'time')}
              {field('quietEnd', 'Until', 'time')}
            </div>
            {period ? (
              <small>
                {c.schedule === 'Instant'
                  ? 'Checks every minute and sends each article once when it enters your top results, including current matches.'
                  : 'Each digest uses the current ranking. Articles can appear in more than one digest. Empty digests are skipped.'}{' '}
                Quiet hours defer sending.
              </small>
            ) : (
              <>
                <label>
                  On verification
                  <select value={c.backfill} onChange={(e) => patch({ backfill: +e.target.value })}>
                    <option value="0">Only new articles</option>
                    <option value="5">Include latest 5 matches</option>
                    <option value="10">Include latest 10 matches</option>
                  </select>
                </label>
                <small>
                  Instant deliveries run when <Wordmark /> discovers a post. Quiet hours defer
                  sending.
                </small>
              </>
            )}
          </>
        )}
        {step === 3 && (
          <>
            {telegram ? (
              <TelegramMessage
                sample={!filtered.length}
                settings={settings}
                update={updateTelegram}
                output={output}
              />
            ) : (
              <>
                <AppPayload
                  c={c}
                  patch={patch}
                  output={output}
                  articles={preview}
                  sample={!filtered.length}
                />
                {!managed && select('format', 'Body format', ['JSON', 'Text', 'Form'])}
              </>
            )}
            {!managed && (
              <>
                <label>
                  Template
                  <textarea
                    ref={templateInput}
                    rows={7}
                    className="font-mono text-xs leading-relaxed resize-y"
                    value={c.template}
                    onChange={(e) => patch({ template: e.target.value })}
                  />
                </label>
                <details>
                  <summary>
                    <Braces size={15} />
                    Insert variable
                    <ChevronDown size={15} className="ml-auto motion-safe:transition" />
                  </summary>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {[
                      'title',
                      ...(period ? ['opens'] : []),
                      'url',
                      'summary',
                      'source',
                      'topic',
                      'publishedAt',
                      'message',
                      'articles',
                      'count',
                      'deliveryId',
                      'event',
                      'discoveredAt',
                      'sourceUrl',
                      'connectionName',
                      'timestamp'
                    ].map((name) => (
                      <button
                        key={name}
                        type="button"
                        className="font-mono text-xs px-2! min-h-8!"
                        onClick={() => insertVariable(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </details>
              </>
            )}
            {!managed && (
              <strong className="flex gap-2 items-center">
                <span className="rounded-full size-2 bg-(--mint-9)" />
                {filtered.length ? 'Live preview' : 'Sample preview'}
              </strong>
            )}
            {managed &&
            ['Custom', 'Make', 'Zapier', 'n8n'].includes(c.provider) ? null : managed ? (
              <details>
                <summary>
                  {c.provider} {c.format}
                  <ChevronDown size={16} className="ml-auto" />
                </summary>
                <pre className="whitespace-pre-wrap wrap-anywhere text-xs max-h-56 overflow-auto">
                  {output}
                </pre>
              </details>
            ) : (
              <pre className="p-3 rounded-lg bg-(--slate-1) whitespace-pre-wrap wrap-anywhere text-xs max-h-56 overflow-auto">
                {output}
              </pre>
            )}
            <small>
              {c.name} · {c.provider} · {c.schedule}
              {period && ' · Most Read ' + period + ' · Top ' + c.limit}
            </small>
          </>
        )}
      </div>
      {step === 3 && previewDraft && (
        <details>
          <summary>
            <Send size={15} />
            Test before saving
            <ChevronDown size={15} className="ml-auto" />
          </summary>
          <div className="mt-3 grid gap-2">
            <small>
              Send one matching article or a sample. New destinations must first confirm a code.
              This can trigger real automations.
            </small>
            {test.id && !test.verified && (
              <label>
                Draft verification code
                <input
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={test.code}
                  onChange={(e) => setTest({ ...test, code: e.target.value })}
                />
              </label>
            )}
            {demo && draft.url === demoUrl && (
              <a href={demoUrl} target="_blank" rel="noreferrer" className="underline">
                Open local inbox ↗
              </a>
            )}
            <div role="status" className="text-xs text-(--mint-11)">
              {test.message}
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                disabled={
                  test.pending ||
                  missingDestination ||
                  !valid ||
                  (!!test.id && !test.verified && !/^\d{6}$/.test(test.code))
                }
                onClick={() => sendDraft()}
              >
                {test.id && !test.verified ? 'Verify & send test' : 'Send test'}
              </button>
              {test.id && (
                <button
                  type="button"
                  disabled={test.pending || missingDestination || !valid}
                  onClick={() => sendDraft(true)}
                >
                  Restart verification
                </button>
              )}
            </div>
          </div>
        </details>
      )}
      <div className="sticky -bottom-5 max-440:-bottom-4 flex gap-2 justify-between py-4 [border-top:1px_solid_var(--slate-6)] bg-(--slate-2)">
        <button type="button" onClick={() => (step ? navigate(step - 1) : cancel())}>
          {step ? (
            <>
              <ArrowLeft size={15} />
              Back
            </>
          ) : (
            'Cancel'
          )}
        </button>
        <button
          className="primary min-w-28 min-h-10!"
          type="submit"
          disabled={
            test.pending ||
            (step === 0 && missingDestination) ||
            (step === lastStep &&
              (missingDestination ||
                (!!period && (!Number.isInteger(c.limit) || c.limit < 1 || c.limit > 50)) ||
                !c.fields.length ||
                (!c.feedOnly && !valid)))
          }
        >
          {step < lastStep ? (
            <>
              Next
              <ArrowRight size={15} />
            </>
          ) : (
            <>
              <Check size={15} />
              {existing ? 'Save changes' : c.feedOnly ? 'Create feed' : 'Create connection'}
            </>
          )}
        </button>
      </div>
    </form>
  )
}
