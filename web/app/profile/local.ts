import { articleIdentity } from '../../../shared/rss/links'
import { currentResource } from './moves'
import { z } from 'zod'
import { topics, type Writer } from './model'

export const link = z
  .string()
  .max(4096)
  .refine((s) => {
    try {
      const u = new URL(s)
      return /^https?:$/.test(u.protocol) && !u.username && !u.password
    } catch {
      return false
    }
  })
export const text = z.string().max(500)
export const links = z.array(link).max(15000)
export const legacyFields = {
  bylines: z.array(z.string().max(6000)),
  quietBylines: z.array(z.string().max(6000)),
  words: z.array(text),
  follows: links,
  muted: links,
  domains: z.array(text),
  hidden: links,
  interests: z.array(z.enum(topics)),
  collections: z.array(z.strictObject({ name: text.min(1), urls: links })),
  language: text,
  duplicates: z.boolean()
}
export const slug = z
  .string()
  .min(1)
  .max(4096)
  .regex(/^[^/#?\\\s]+$/)
  .refine((s) => !['.', '..'].includes(s))
export const time = z.int().nonnegative().max(8640000000000000)
const reference = z.strictObject({
  name: z.string().min(1).max(4096),
  url: link,
  slug: slug.optional(),
  kind: z.enum(['resource', 'post', 'link']),
  topic: text.optional(),
  price: text.optional(),
  labels: z.array(text).max(100).optional(),
  checked: z.iso.date().optional()
})
export type Reference = z.infer<typeof reference>
const personalFields = {
  remember: z.boolean(),
  recent: z.array(reference.extend({ at: time })).max(50),
  notes: z.record(
    link,
    z.strictObject({
      name: z.string().min(1).max(4096),
      body: z.string().min(1).max(8000),
      at: time
    })
  ),
  custom: z
    .array(
      reference.extend({ kind: z.literal('link'), description: z.string().max(2000), at: time })
    )
    .max(15000),
  compared: z.array(reference.extend({ kind: z.literal('resource') })).max(4),
  items: z
    .record(link, reference)
    .refine((items) => Object.entries(items).every(([url, item]) => url === item.url)),
  snoozed: z.record(link, time)
}
// Store only the metadata needed to open an original article after its RSS detail expires.
const queued = z.strictObject({
  url: link,
  title: z.string().min(1).max(4096),
  publisher: text.min(1),
  publisherUrl: link.optional(),
  queuedAt: time,
  articleId: text.regex(/^[a-zA-Z0-9_-]+$/).optional(),
  expiresAt: time.optional()
})
export type Queued = z.infer<typeof queued>
const queue = z
  .array(queued)
  .max(5000)
  .refine(
    (rows) =>
      new Set(rows.map((row) => (URL.canParse(row.url) ? articleIdentity(row.url) : row.url)))
        .size === rows.length
  )
export const v4Fields = { ...legacyFields, ...personalFields }
export const profileFields = { ...v4Fields, queue }
export const settings = z.object({
  queue: queue.default([]),
  ...legacyFields,
  remember: personalFields.remember.default(true),
  recent: personalFields.recent.default([]),
  notes: personalFields.notes.default({}),
  custom: personalFields.custom.default([]),
  compared: personalFields.compared.default([]),
  items: personalFields.items.default({}),
  snoozed: personalFields.snoozed.default({}),
  bylines: profileFields.bylines.default([]),
  quietBylines: profileFields.quietBylines.default([]),
  words: profileFields.words.default([])
})
export type Settings = z.infer<typeof settings>
export const initial: Settings = {
  queue: [],
  recent: [],
  remember: true,
  notes: {},
  custom: [],
  compared: [],
  items: {},
  snoozed: {},
  bylines: [],
  quietBylines: [],
  words: [],
  follows: [],
  muted: [],
  domains: [],
  hidden: [],
  interests: [],
  collections: [],
  language: '',
  duplicates: true
}
export const key = 'csbuddy-profile-v1'
export function opml(writers: Writer[]) {
  const xmlEscape = (s: string) =>
    s
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
  return (
    '<?xml version="1.0" encoding="UTF-8"?><opml version="2.0"><head><title>CSBuddy</title></head><body>' +
    writers
      .filter((w) => w.feed)
      .map(
        (w) =>
          '<outline type="rss" text="' +
          xmlEscape(w.name) +
          '" htmlUrl="' +
          xmlEscape(w.url) +
          '" xmlUrl="' +
          xmlEscape(w.feed!) +
          '"/>'
      )
      .join('') +
    '</body></opml>'
  )
}
export function subscriptions(xml: string, writers: Writer[]) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error()
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.documentElement.nodeName !== 'opml' || doc.querySelector('parsererror')) throw Error()
  const byFeed = new Map(writers.filter((w) => w.feed).map((w) => [w.feed, w.url]))
  const byPage = new Map(writers.map((w) => [w.url, w.feed]))
  const nodes = [...doc.querySelectorAll('opml > body outline[xmlUrl]')]
  if (nodes.length > 15000) throw Error()
  const matched = nodes
    .map((n) => {
      const feed = n.getAttribute('xmlUrl')!
      const page = n.getAttribute('htmlUrl') ?? ''
      // Several catalog pages can share a feed. Preserve the exact followed page.
      return byPage.get(page) === feed ? page : (byFeed.get(feed) ?? page)
    })
    .map(currentResource)
    .filter((u) => byPage.has(u))
  const urls = [...new Set(matched)]
  return { urls, unknown: nodes.length - matched.length, duplicates: matched.length - urls.length }
}
export function download(value: string, filename: string) {
  const a = document.createElement('a')
  a.download = filename
  a.href = URL.createObjectURL(new Blob([value], { type: 'application/octet-stream' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function toggle(values: string[], v: string) {
  return values.includes(v) ? values.filter((x) => x !== v) : [...values, v]
}
