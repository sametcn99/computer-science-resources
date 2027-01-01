'use client'
import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { link } from '../profile/local'
import { dayNumber, announce, listen, privateOn, readStart } from './preferences'
const key = 'csbuddy-start-activity-v1'
const token = z.string().max(4096)
const record = z.strictObject({
  day: z.int(),
  read: z.array(token),
  saved: z.array(token),
  done: z.array(token),
  topics: z.array(token),
  publishers: z.array(token),
  sources: z.array(z.strictObject({ id: token, name: token }))
})
const recent = z.strictObject({
  kind: z.enum(['resource', 'article', 'search', 'topic']),
  name: token,
  at: z.int().min(0).max(8640000000000000),
  url: link.optional(),
  scope: z.enum(['Library', 'All', 'Resources', 'Articles']).optional()
})
const schema = z.strictObject({ days: z.array(record).max(28), recent: z.array(recent).max(30) })
type Activity = z.infer<typeof schema>
type Recent = z.infer<typeof recent>
type Kind = 'read' | 'saved' | 'done' | 'topics' | 'publishers'
const empty: Activity = { days: [], recent: [] }
let last: string | null | undefined,
  data = empty
let temporary = false
function state() {
  if (temporary) return data
  try {
    const raw = localStorage.getItem(key)
    if (raw !== last) {
      last = raw
      data = raw ? schema.parse(JSON.parse(raw)) : empty
    }
  } catch {
    data = empty
  }
  return data
}
function store(next: Activity) {
  data = next
  try {
    const raw = JSON.stringify(data)
    localStorage.setItem(key, raw)
    last = raw
    temporary = false
  } catch {
    temporary = true
  }
  announce()
}
export const useActivity = () => useSyncExternalStore(listen, state, () => empty)
export function pruneActivity(day: number) {
  const old = state()
  const days = old.days.filter((row) => row.day > day - 28 && row.day <= day)
  if (days.length !== old.days.length) store({ ...old, days })
}
export const activityTemporary = () => temporary
export function forget(kind: 'insights' | 'history' | 'searches' | Recent) {
  const old = state()
  store(
    kind === 'insights'
      ? { ...old, days: [] }
      : {
          ...old,
          recent: old.recent.filter((row) =>
            kind === 'history'
              ? row.kind === 'search'
              : kind === 'searches'
                ? row.kind !== 'search'
                : row !== kind
          )
        }
  )
}
export function remember(item: Omit<Recent, 'at'>) {
  const { history, searches } = readStart().value
  if (!privateOn() || !(item.kind === 'search' ? searches : history)) return
  const parsed = recent.safeParse({ ...item, at: Date.now() })
  if (!parsed.success) return
  const old = state()
  store({
    ...old,
    recent: [
      parsed.data,
      ...old.recent.filter(
        (r) => r.kind !== item.kind || (r.url ?? r.name) !== (item.url ?? item.name)
      )
    ].slice(0, 30)
  })
}
export function updateBuckets(
  days: Activity['days'],
  day: number,
  kind: Kind,
  ids: string[],
  add: boolean,
  publisher?: string
) {
  const bucket = days.find((d) => d.day === day) ?? {
    day,
    read: [],
    saved: [],
    done: [],
    topics: [],
    publishers: [],
    sources: []
  }
  const set = new Set<string>(bucket[kind])
  for (const id of ids)
    if (add) set.add(id)
    else set.delete(id)
  const sources = publisher
    ? [
        ...bucket.sources.filter((row) => row.id !== ids[0]),
        { name: publisher.slice(0, 500), id: ids[0] }
      ]
    : bucket.sources
  return [
    { ...bucket, [kind]: Array.from(set), sources },
    ...days.filter((d) => d.day !== day && d.day > day - 28 && d.day <= day)
  ].slice(0, 28)
}
export function track(kind: Kind, ids: string[], add = true, publisher?: string) {
  if (!privateOn() || !readStart().value.insights || !ids.length) return
  const old = state()
  const day = dayNumber()
  const existing = new Set(old.days.find((d) => d.day === day)?.[kind])
  const changed = ids.filter((id) => existing.has(id) !== add)
  if (!changed.length) return
  store({ ...old, days: updateBuckets(old.days, day, kind, changed, add, publisher) })
  return (stillEligible?: Set<string>) => {
    if (!privateOn() || !readStart().value.insights) return
    const latest = state()
    // An undo after midnight belongs to the original calendar day. Never
    // reconstruct a bucket that was cleared or expired in another tab.
    const days = latest.days.map((d) => {
      if (d.day !== day) return d
      const set = new Set(d[kind])
      for (const id of changed) {
        if (stillEligible && !stillEligible.has(id)) continue
        if (add) set.delete(id)
        else set.add(id)
      }
      return { ...d, [kind]: [...set] }
    })
    store({ ...latest, days })
  }
}
export function opened(title: string, url: string, publisher: string) {
  remember({ kind: 'article', name: title, url })
  if (publisher) track('publishers', [url], true, publisher)
}
