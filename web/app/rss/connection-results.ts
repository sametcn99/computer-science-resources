import { z } from 'zod'
import type { connectionGuide } from '../agent-guidance'
import { opened } from '../webmcp/results'

const text = z.string()
const count = z.int()
const summary = z.object({
  id: text,
  name: text,
  provider: text,
  status: text,
  health: text,
  hasFeed: z.boolean(),
  mostRead: text,
  schedule: text.nullable()
})
const timestamp = count.nullish()
export const connectionResults = {
  list_rss_connection_recipes: z.object({
    recipes: z.array(
      z.object({
        title: text,
        description: text,
        provider: text,
        schedule: text,
        mostRead: text.optional(),
        limit: count
      })
    ),
    layouts: z.record(text, z.array(text)),
    schedules: z.array(text),
    feedFormats: z.array(text)
  }),
  preview_rss_connection: z.object({
    name: text,
    mostRead: text.optional(),
    limit: count,
    topics: z.array(text),
    query: text,
    include: text,
    hours: count,
    formats: z.array(text).optional(),
    provider: text.optional(),
    schedule: text.optional(),
    format: text.optional(),
    sample: z.union([text, z.looseObject({ title: text, url: text })])
  }),
  sample_rss_connection_matches: z.object({
    version: text,
    checked: count,
    matched: count,
    articles: z.array(
      z.object({ title: text, url: text, published: text.nullable(), opens: count.optional() })
    )
  }),
  draft_rss_connection: opened,
  list_rss_connections: z.object({
    connections: z.array(summary),
    unavailable: count,
    next: count.nullable()
  }),
  get_rss_connection: summary.extend({
    pauseReason: text.nullish(),
    deleteAt: timestamp,
    lastAttempt: timestamp,
    lastCode: timestamp,
    advice: text.optional(),
    stats: z
      .object({ lastDelivered: timestamp, delivered: count, failed: count, pending: count })
      .nullish(),
    filters: z.object({ topics: count, sources: count, excludedSources: count, hours: count }),
    timing: z
      .object({ time: text, timezone: text, interval: count, weekday: count, limit: count })
      .optional()
  }),
  list_rss_deliveries: z.object({
    deliveries: z.array(
      z.object({
        id: text,
        status: text,
        code: timestamp,
        attempts: count,
        created: count,
        due: timestamp,
        attempted: timestamp,
        duration: timestamp,
        advice: text.optional()
      })
    )
  }),
  edit_rss_connection: opened,
  manage_rss_connection: z.object({ action: text, accepted: z.literal(true), queued: z.boolean() }),
  open_rss_connections: z.object({ opened: z.literal(true) })
} satisfies Record<keyof typeof connectionGuide, z.ZodType>
