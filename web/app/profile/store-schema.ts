import { z } from 'zod'
import { tabs, maxSources, maxTopics } from '../rss/filters'
import { link, links, text, slug, time } from './local'
const filters = z.strictObject({
  tab: z.enum(tabs),
  query: text,
  topics: z.array(text).max(maxTopics),
  sources: z.array(link).max(maxSources),
  days: z.enum(['', '1', '7', '30']),
  window: z.enum(['24h', '7d']).optional(),
  oldest: z.boolean()
})
const counter = z.int().nonnegative()
const date = z.string().refine((value) => Number.isFinite(Date.parse(value)))
export const post = z.strictObject({
  title: z.string(),
  url: link,
  summary: z.string(),
  published: date.nullable(),
  author: z.string().optional(),
  publisherUrl: link.optional(),
  articleId: text.regex(/^[a-zA-Z0-9_-]+$/).optional(),
  expiresAt: counter.optional(),
  discussion: z
    .strictObject({
      id: counter,
      url: link,
      label: text,
      points: z.int().optional(),
      comments: counter.optional()
    })
    .optional(),
  tag: text.optional(),
  kind: z.literal('resource').optional(),
  webOnly: z.boolean().optional(),
  source: z.strictObject({ name: text, url: link, topic: text, subtopic: text.optional() }),
  opens: counter.optional(),
  detailViews: counter.optional(),
  outboundOpens: counter.optional(),
  shares: counter.optional(),
  saves: counter.optional(),
  // The Following feed also attaches these local classifications.
  tags: z.array(text).optional(),
  language: text.optional(),
  domain: text.optional(),
  key: z.string().optional()
})
export const snapshot = z.strictObject({
  at: counter,
  catalog: text.optional(),
  row: z.strictObject({
    labels: z.array(text).max(100).optional(),
    name: z.string(),
    url: link,
    slug,
    canonicalSlug: slug.optional(),
    addedAt: date,
    exercise: z.string().optional(),
    description: z.string(),
    accessCheck: z.strictObject({ status: z.enum(['unconfirmed', 'reviewed']), date }).optional(),
    price: text,
    category: text,
    topic: text,
    subtopic: text.optional()
  })
})
export const resources = {
  resources: links,
  pins: z
    .array(
      z.strictObject({
        label: text,
        href: z
          .string()
          .max(6000)
          .regex(/^\/resources(?:[/?]|$)/)
          .refine((v) => {
            const url = new URL(v, 'https://local.invalid')
            return (
              url.origin === 'https://local.invalid' &&
              /^\/resources(?:\/|$)/.test(url.pathname) &&
              !url.hash
            )
          })
      })
    )
    .max(3),
  view: z.enum(['grid', 'list']),
  stacked: z.boolean(),
  infinite: z.boolean()
}
export const oldReader = z.strictObject({
  read: z.array(link),
  view: z.enum(['grid', 'list', 'compact']),
  infinite: z.boolean(),
  savedViews: z.array(z.strictObject({ id: text, name: text, filters })),
  saved: z.array(post)
})

export const reader = oldReader.extend({ readAt: z.record(link, time) })
const { resources: saved, ...preferences } = resources
export const resourceState = z.object({
  ...preferences,
  saved,
  snapshots: z.record(link, snapshot)
})
// Older stores legitimately contain only a subset of preferences.
export const resourcePatch = resourceState.partial()
export const readerPatch = reader.partial()
