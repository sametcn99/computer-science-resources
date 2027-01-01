'use client'
import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { topics } from '../../../shared/resource-facets'
import { toolIds } from '../tools/registry'
import { widgetIds, layout } from './widget-registry'
import { link } from '../profile/local'
import { readOption } from '../discovery/device'
import { enabled } from '../discovery/features'

export const startKey = 'csbuddy-start-v1'
export const shortcut = z.strictObject({
  name: z.string().trim().min(1).max(60),
  url: link.refine((s) => /^https?:\/\//i.test(s) && !/[\s\\]/.test(s)),
  icon: z.string().max(8).optional()
})
export type Shortcut = z.infer<typeof shortcut>
const ids = z
  .array(z.enum(widgetIds))
  .max(widgetIds.length)
  .refine((arr) => arr.length === new Set(arr).size)
const identifier = z.string().regex(/^[a-z][a-z0-9-]{0,69}$/)
const unique = <T>(xs: T[]) => xs.length === new Set(xs).size
const progress = z.strictObject({
  topics: z.array(identifier).max(500).refine(unique),
  papers: z.array(identifier).max(500).refine(unique),
  challenges: z
    .array(
      z.strictObject({
        id: identifier,
        day: z.int().min(0).max(100000),
        result: z.enum(['solved', 'skipped'])
      })
    )
    .max(365),
  quizzes: z
    .array(
      z.strictObject({
        id: identifier,
        day: z.int().min(0).max(100000),
        answer: z.int().min(0).max(3)
      })
    )
    .max(365)
})
export const options = z.strictObject({
  layout: z.strictObject({
    order: ids,
    visible: ids,
    clock: z.boolean(),
    date: z.boolean(),
    greeting: z.boolean(),
    compact: z.boolean(),
    background: z.enum(['Glow', 'Plain', 'Dusk'])
  }),
  links: z
    .array(shortcut)
    .max(50)
    .refine((rows) => unique(rows.map((r) => URL.parse(r.url)?.href ?? r.url))),
  interests: z.array(z.enum(topics)).max(topics.length).refine(unique),
  tools: z.array(z.enum(toolIds)).max(toolIds.length).refine(unique),
  progress
})
const schema = options.extend({
  version: z.literal(1),
  welcome: z.boolean(),
  history: z.boolean(),
  searches: z.boolean(),
  insights: z.boolean(),
  goal: z.int().min(0).max(999)
})
export type Preferences = z.infer<typeof schema>
export const defaults: Preferences = {
  version: 1,
  layout: layout(),
  welcome: true,
  history: false,
  searches: false,
  insights: false,
  goal: 0,
  interests: [],
  links: [
    { name: 'GitHub', url: 'https://github.com/' },
    { name: 'MDN', url: 'https://developer.mozilla.org/en-US/' },
    { name: 'Stack Overflow', url: 'https://stackoverflow.com/' },
    { name: 'Docker', url: 'https://hub.docker.com/' },
    { name: 'npm', url: 'https://www.npmjs.com/' }
  ],
  tools: ['json', 'timestamp', 'uuid', 'base64', 'jwt', 'regex'],
  progress: { topics: [], papers: [], challenges: [], quizzes: [] }
}
export const dayNumber = (date = new Date()) =>
  Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
export const toggleChoice = <T>(rows: T[], item: T) =>
  rows.includes(item) ? rows.filter((x) => x !== item) : [...rows, item]
export const privateOn = () =>
  enabled('personalization') &&
  enabled('workspace') &&
  enabled('start') &&
  readOption('hide-personal') !== '1'
export function parsePreferences(raw: string) {
  const data = JSON.parse(raw)
  if (
    data?.version === 1 &&
    Array.isArray(data.layout?.order) &&
    Array.isArray(data.layout?.visible)
  ) {
    for (const k of ['order', 'visible'])
      data.layout[k] = data.layout[k].filter((id: (typeof widgetIds)[number]) =>
        widgetIds.includes(id)
      )
  }
  const result = schema.parse(data)
  result.layout.order = [...new Set([...result.layout.order, ...widgetIds])]
  return result
}

const changed = 'csbuddy:start-change'
export function listen(fn: () => void) {
  window.addEventListener('storage', fn)
  window.addEventListener('pageshow', fn)
  window.addEventListener(changed, fn)
  return () => {
    window.removeEventListener('storage', fn)
    window.removeEventListener('pageshow', fn)
    window.removeEventListener(changed, fn)
  }
}
export function announce() {
  window.dispatchEvent(new Event(changed))
}
const initial = { value: defaults, temporary: false, invalid: false }
let current = initial
let last: string | null | undefined
export function readStart() {
  if (current.temporary) return current
  try {
    const raw = localStorage.getItem(startKey)
    if (raw !== last) {
      last = raw
      try {
        current = raw ? { value: parsePreferences(raw), temporary: false, invalid: false } : initial
      } catch {
        current = { ...initial, invalid: true }
      }
    }
  } catch {
    current = { ...current, temporary: true }
  }
  return current
}
export function useStart() {
  return useSyncExternalStore(listen, readStart, () => initial)
}
export function updateStart(patch: Partial<Preferences>, persistOnly = false, reset = false) {
  const prev = readStart()
  if (prev.invalid && !reset) return false
  const parsed = schema.safeParse({ ...prev.value, ...patch })
  if (!parsed.success) return false
  const raw = JSON.stringify(parsed.data)
  let temporary = false
  try {
    localStorage.setItem(startKey, raw)
    last = raw
  } catch {
    if (persistOnly) return false
    temporary = true
  }
  current = { value: parsed.data, temporary, invalid: false }
  announce()
  return true
}
export function pin(item: Shortcut) {
  const { links } = readStart().value
  if (links.some((r) => new URL(r.url).href === new URL(item.url).href))
    return 'Already in quick links'
  if (links.length >= 50) return 'Quick links are full'
  return updateStart({
    links: [...links, { url: item.url, name: item.name.slice(0, 60), icon: item.icon }]
  })
    ? 'Pinned to Start'
    : 'Could not add shortcut'
}
