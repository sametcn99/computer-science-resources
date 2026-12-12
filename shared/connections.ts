import { forumFields, compose, type Payload } from './payloads'
import { telegramPost, telegramTarget, type TelegramSettings } from './telegram'
import type { Post } from './rss/posts'
import { normalize, wholeWord } from './search'

export const templates = {
  Custom: { event: '{{event}}', deliveryId: '{{deliveryId}}', articles: '{{articles}}' },
  Discord: { content: '{{message}}', allowed_mentions: { parse: [] } },
  Telegram: { text: '{{message}}', link_preview_options: { is_disabled: true } },
  Slack: { text: '{{message}}' },
  n8n: { articles: '{{articles}}', count: '{{count}}' },
  Make: { items: '{{articles}}' },
  Zapier: { items: '{{articles}}' },
  Gotify: { title: '{{connectionName}}', message: '{{message}}', priority: 5 },
  ntfy: '{{message}}'
}
export type Provider = keyof typeof templates
export function templateFor(provider: Provider) {
  return JSON.stringify(templates[provider], null, 2)
}
export const telegramToken = /^\d+:[a-zA-Z0-9_-]+$/
export const telegramChat = /^(?:-?[1-9]\d{0,15}|@[a-zA-Z][a-zA-Z0-9_]{3,31})$/
export const initial = {
  name: '',
  feedOnly: false,
  provider: 'Custom' as Provider,
  url: '',
  telegramChatId: '',
  ntfyPriority: 3,
  ntfyTags: '',
  headers: '',
  secret: '',
  method: 'POST',
  template: templateFor('Custom'),
  format: 'JSON',
  timeout: 10,
  topics: [] as string[],
  sources: [] as string[],
  excludedSources: [] as string[],
  query: '',
  include: '',
  exclude: '',
  all: false,
  fields: ['title', 'summary', 'source', 'topic'],
  hours: 0,
  mostRead: '' as '' | '24h' | '7d',
  schedule: 'Instant',
  interval: 60,
  time: '09:00',
  weekday: 1,
  timezone: 'UTC',
  limit: 10,
  backfill: 0,
  quietStart: '',
  quietEnd: ''
}
export type Config = typeof initial & {
  telegram?: TelegramSettings
  payload?: Payload
  thread?: string
  forum?: string
  tags?: string
}
export type Article = Post & { discoveredAt: string }
export function matches(c: Config, p: Post, now = Date.now()) {
  if (c.mostRead && (!(p.opens && p.opens > 0) || (p.expiresAt ?? 0) <= now)) return false
  if (c.hours && Date.parse(p.published ?? '') < now - c.hours * 3600000) return false
  if (c.topics.length && !c.topics.includes(p.source.topic)) return false
  if (c.sources.length && !c.sources.includes(p.source.url)) return false
  if (c.excludedSources.includes(p.source.url)) return false
  const fields: Record<string, string> = {
    title: p.title,
    summary: p.summary,
    source: p.source.name,
    topic: p.source.topic
  }
  const text = ' ' + normalize(c.fields.map((k) => fields[k]).join(' ')) + ' '
  const contains = (word: string) => text.includes(wholeWord(word) ? ' ' + word + ' ' : word)
  const words = (value: string) => value.split(',').map(normalize).filter(Boolean)
  const include = words(c.include)
  return (
    normalize(c.query).split(' ').filter(Boolean).every(contains) &&
    !words(c.exclude).some(contains) &&
    (!include.length || (c.all ? include.every(contains) : include.some(contains)))
  )
}

export function render(
  c: Config,
  articles: Article[],
  deliveryId: string,
  event: string,
  timestamp: string
) {
  if (c.payload) return compose(c, c.payload, articles, deliveryId, event, timestamp)
  if (c.provider === 'Telegram' && c.telegram && c.telegram.layout !== 'Custom JSON') {
    return JSON.stringify({
      ...telegramPost(c.name, articles, c.telegram),
      ...telegramTarget(c.telegramChatId, c.telegram.thread)
    })
  }
  const first = articles[0]
  const values: Record<string, unknown> = {
    event,
    deliveryId,
    timestamp,
    connectionName: c.name,
    articles,
    count: articles.length,
    opens: first.opens ?? 0,
    title: first.title,
    url: first.url,
    summary: first.summary,
    publishedAt: first.published,
    discoveredAt: first.discoveredAt,
    source: first.source.name,
    sourceUrl: first.source.url,
    topic: first.source.topic,
    articleId: first.url,
    message: articles.map((p) => p.title + '\n' + p.url).join('\n\n')
  }
  function substitute(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(substitute)
    if (value && typeof value === 'object')
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, substitute(v)]))
    if (typeof value !== 'string') return value
    const exact = value.match(/^\{\{(\w+)\}\}$/)
    if (exact && Object.hasOwn(values, exact[1])) return values[exact[1]]
    return value.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (!Object.hasOwn(values, key)) throw Error('Unknown variable ' + key)
      return String(values[key] ?? '')
    })
  }
  const result = substitute(c.format === 'Text' ? c.template : JSON.parse(c.template))
  if (c.provider === 'Telegram') {
    if (
      !result ||
      typeof result !== 'object' ||
      !('text' in result) ||
      typeof result.text !== 'string' ||
      !result.text.trim()
    )
      throw Error('Telegram requires text')
    if (
      'message_thread_id' in result &&
      Number(result.message_thread_id) !== Number(c.telegram?.thread || 0)
    ) {
      if (c.telegram) throw Error('Set the topic in Destination')
      return JSON.stringify({ ...result, chat_id: c.telegramChatId })
    }
    return JSON.stringify({ ...result, ...telegramTarget(c.telegramChatId, c.telegram?.thread) })
  }
  if (c.provider === 'Discord' && c.forum && result && typeof result === 'object')
    return JSON.stringify({ ...result, ...forumFields(c, first.title) })
  if (
    c.provider === 'Slack' &&
    c.thread &&
    c.format === 'JSON' &&
    result &&
    typeof result === 'object'
  )
    return JSON.stringify({ ...result, thread_ts: c.thread })
  if (c.format === 'Text') return String(result)
  if (c.format === 'Form') return new URLSearchParams(result as Record<string, string>).toString()
  return JSON.stringify(result)
}

export const sample: Article = {
  title: 'A guide to SQLite',
  url: 'https://example.com/sqlite',
  summary: 'Exploring transactions and indexes.',
  published: '2026-01-01T12:00:00Z',
  discoveredAt: '2026-01-01T12:01:00Z',
  source: { name: 'Example', url: 'https://example.com', topic: 'Engineering Publications' }
}
const rankedSample = { ...sample, opens: 42 }
export function sampleFor(c: Config): Article {
  return c.mostRead ? rankedSample : sample
}
export type Connection = {
  id: string
  status: string
  config: Config
  deleteAt?: number | null
  pauseReason?: string | null
  lastAttempt?: number | null
  lastCode?: number | null
  stats?: { lastDelivered?: number | null; delivered: number; failed: number; pending: number }
  host: string
  feedToken?: string | null
  deliveries: {
    id: string
    status: string
    code: number
    attempts: number
    created: number
    due: number
    attempted?: number | null
    duration: number
  }[]
}
