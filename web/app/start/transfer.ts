import { z } from 'zod'
import { type Preferences, options } from './preferences'
import { mergeLinks } from './shortcuts'
import { widgetIds } from './widget-registry'

const file = z.strictObject({
  format: z.literal('csbuddy-start'),
  version: z.literal(1),
  data: options.partial()
})
export type Parts = keyof z.infer<typeof options>
export const parts: Parts[] = ['layout', 'links', 'interests', 'tools', 'progress']
export function exportStart(prefs: Preferences, include: Parts[]) {
  return JSON.stringify(
    {
      format: 'csbuddy-start',
      version: 1,
      data: Object.fromEntries(include.map((name) => [name, prefs[name]]))
    },
    null,
    2
  )
}
export function previewStart(
  text: string,
  prefs: Preferences,
  merge: boolean,
  valid?: Set<string>
) {
  if (text.length > 1_000_000) throw Error('File too large')
  const { data } = file.parse(JSON.parse(text))
  const keys = parts.filter((k) => data[k] !== undefined)
  if (!keys.length) throw Error('Choose a non-empty Start file.')
  if (data.layout && data.layout.order.length !== widgetIds.length)
    throw Error('Incomplete layout.')
  const union = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])]
  const conflicts = []
  const overlap: string[] = []
  if (data.links) {
    for (const row of data.links)
      if (prefs.links.some((x) => new URL(x.url).href === new URL(row.url).href))
        conflicts.push(row.name)
    if (merge) data.links = mergeLinks(prefs.links, data.links)
  }
  if (data.progress) {
    const progress = data.progress
    const old = prefs.progress
    for (const name of ['topics', 'papers'] as const)
      for (const id of progress[name]) {
        if (valid && !valid.has(name + '/' + id)) throw Error('Unknown learning ID.')
        if (old[name].includes(id)) overlap.push(name + '/' + id)
      }
    for (const name of ['quizzes', 'challenges'] as const) {
      const seen = new Set<string>()
      for (const { id, day } of progress[name]) {
        if (
          (valid && !valid.has(name + '/' + id)) ||
          seen.has(id + '/' + day) ||
          day < 0 ||
          day > 100000
        )
          throw Error('Invalid daily progress.')
        seen.add(id + '/' + day)
        if (old[name].some((row) => row.id === id && row.day === day))
          overlap.push(name + '/' + id + '/' + day)
      }
    }
    if (merge) {
      const combined = <T extends { day: number; id: string }>(first: T[], other: T[]) =>
        [...first, ...other.filter((r) => !first.some((p) => p.id === r.id && p.day === r.day))]
          .sort((a, b) => b.day - a.day)
          .slice(0, 365)
      data.progress = {
        topics: union(old.topics, progress.topics),
        papers: union(old.papers, progress.papers),
        quizzes: combined(old.quizzes, progress.quizzes),
        challenges: combined(old.challenges, progress.challenges)
      }
    }
  }
  if (merge && data.interests) data.interests = union(prefs.interests, data.interests)
  if (merge && data.tools) data.tools = union(prefs.tools, data.tools)
  return { keys, conflicts, overlap, patch: options.partial().parse(data) }
}
