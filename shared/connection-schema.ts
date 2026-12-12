import { z } from 'zod'
import { templates } from './connections'
import { articleFields } from './payloads'
import { telegramLayouts, validThread } from './telegram'

const list = z.array(z.string().max(2048)).max(24)
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const schema = z.object({
  name: z.string().trim().min(1).max(100),
  feedOnly: z.boolean().default(false),
  url: z.union([z.url().max(4096), z.literal('')]),
  ntfyPriority: z.int().min(1).max(5).default(3),
  ntfyTags: z
    .string()
    .trim()
    .max(150)
    .regex(/^[a-zA-Z0-9_, -]*$/)
    .default(''),
  forum: z.string().max(100).optional(),
  tags: z.string().max(120).optional(),
  thread: z.string().max(30).optional(),
  payload: z
    .object({
      poll: z.string().max(300).default(''),
      answers: z.string().max(560).default('Yes\nNo'),
      duration: z.int().min(1).max(768).default(24),
      multiple: z.boolean().default(false),
      actionUrl: z.string().max(1024).default(''),
      actionLabel: z.string().max(60).default('Acknowledge'),
      sourceButton: z.boolean().default(false),
      title: z.string().max(150).default(''),
      style: z.string().max(40),
      summary: z.boolean(),
      source: z.boolean(),
      topic: z.boolean(),
      date: z.boolean(),
      button: z.boolean(),
      color: z.string().max(7),
      silent: z.boolean(),
      tts: z.boolean(),
      suppress: z.boolean(),
      image: z.string().max(1024),
      thumbnail: z.string().max(1024),
      footer: z.string().max(200),
      divider: z.boolean(),
      heading: z.boolean(),
      click: z.boolean(),
      icon: z.string().max(1024),
      attach: z.string().max(1024),
      delay: z.enum(['', '5m', '15m', '30m', '1h', '3h', '6h', '12h']),
      cache: z.boolean(),
      firebase: z.boolean(),
      sequence: z.string().max(64),
      clear: z.boolean(),
      root: z.string().max(50),
      fields: z.array(z.enum(articleFields)).max(articleFields.length),
      label: z.string().max(60)
    })
    .optional(),
  telegram: z
    .object({
      layout: z.enum(telegramLayouts),
      thread: z.string().refine(validThread),
      silent: z.boolean(),
      protect: z.boolean(),
      previews: z.boolean(),
      button: z.boolean()
    })
    .optional(),
  telegramChatId: z.string().max(64).default(''),
  provider: z.enum(templatesKeys()),
  headers: z.string().max(4096),
  secret: z.string().max(512),
  method: z.enum(['POST', 'PUT', 'PATCH']),
  format: z.enum(['JSON', 'Text', 'Form']),
  template: z.string().min(1).max(8192),
  timeout: z.int().min(3).max(15),
  topics: list,
  sources: list,
  excludedSources: list,
  fields: z
    .array(z.enum(['title', 'summary', 'source', 'topic']))
    .min(1)
    .max(4),
  query: z.string().max(200),
  include: z.string().max(512),
  exclude: z.string().max(512),
  all: z.boolean(),
  mostRead: z
    .enum(['', '24h', '7d'])
    .default('')
    .describe(
      'Rank by CSBuddy opens over 24h or 7d. Leave empty for new articles. Independent of publication age.'
    ),
  hours: z.int().min(0).max(720),
  schedule: z.enum(['Instant', '15 minutes', 'Hourly', '6 hours', 'Daily', 'Weekly', 'Custom']),
  interval: z.int().min(1).max(10080).default(60),
  time: clock,
  weekday: z.int().min(0).max(6),
  timezone: z.string().max(80),
  limit: z.int().min(1).max(50),
  backfill: z.int().min(0).max(10),
  quietStart: clock.or(z.literal('')),
  quietEnd: clock.or(z.literal(''))
})
function templatesKeys() {
  return Object.keys(templates) as (keyof typeof templates)[]
}
