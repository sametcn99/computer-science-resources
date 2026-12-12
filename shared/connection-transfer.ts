import { z } from 'zod'
import { initial, templates, templateFor, type Config } from './connections'
import { articleFields, defaults, formatFor, layouts, preset } from './payloads'
import { telegramDefaults } from './telegram'

export const backupSchema = z.object({
  version: z.literal(1),
  connections: z.record(z.uuid(), z.string().regex(/^[a-f0-9]{64}$/))
})
const list = z.array(z.string().max(2048)).max(24)
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
// Never spread the original config into a public recipe. Strip unknown keys in both directions.
const recipe = z.object({
  version: z.literal(1),
  provider: z.enum(Object.keys(templates) as [Config['provider'], ...Config['provider'][]]),
  feedOnly: z.boolean(),
  topics: list,
  sources: list,
  excludedSources: list,
  query: z.string().max(200),
  include: z.string().max(512),
  exclude: z.string().max(512),
  all: z.boolean(),
  fields: z
    .array(z.enum(['title', 'summary', 'source', 'topic']))
    .min(1)
    .max(4),
  mostRead: z.enum(['', '24h', '7d']).default(''),
  hours: z.int().min(0).max(720),
  schedule: z.enum(['Instant', '15 minutes', 'Hourly', '6 hours', 'Daily', 'Weekly', 'Custom']),
  interval: z.int().min(1).max(10080),
  time: clock,
  weekday: z.int().min(0).max(6),
  timezone: z.string().max(80),
  limit: z.int().min(1).max(50),
  quietStart: clock.or(z.literal('')),
  quietEnd: clock.or(z.literal('')),
  payload: z
    .object({
      style: z.string().max(40),
      color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
      summary: z.boolean(),
      source: z.boolean(),
      topic: z.boolean(),
      date: z.boolean(),
      button: z.boolean(),
      divider: z.boolean(),
      heading: z.boolean(),
      fields: z.array(z.enum(articleFields)).max(articleFields.length)
    })
    .optional(),
  telegram: z
    .object({
      layout: z.enum(['Headlines', 'Summaries', 'Custom JSON']),
      silent: z.boolean(),
      protect: z.boolean(),
      previews: z.boolean(),
      button: z.boolean()
    })
    .optional()
})
export function encodeRecipe(c: Config) {
  const data = recipe.parse({ ...c, version: 1 })
  const encoded = encodeURIComponent(JSON.stringify(data))
  if (encoded.length > 16000) throw Error('Recipe too long. Select fewer sources.')
  return encoded
}
export function decodeRecipe(value: string): Config {
  if (value.length > 16000) throw Error()
  const { version, provider, payload, telegram, ...settings } = recipe.parse(
    JSON.parse(decodeURIComponent(value))
  )
  new Intl.DateTimeFormat('en', { timeZone: settings.timezone })
  if (payload && !(layouts[provider] as string[]).includes(payload.style)) throw Error()
  return {
    ...initial,
    ...settings,
    provider,
    name: 'Shared ' + (settings.feedOnly ? 'feed' : provider + ' recipe'),
    payload: payload ? { ...defaults, ...preset(provider), ...payload } : preset(provider),
    telegram:
      provider === 'Telegram'
        ? {
            ...telegramDefaults,
            ...telegram,
            layout: telegram?.layout === 'Summaries' ? 'Summaries' : 'Headlines'
          }
        : undefined,
    template: provider === 'ntfy' ? '{{message}}' : templateFor(provider),
    format: formatFor(provider, payload?.style ?? '')
  }
}
