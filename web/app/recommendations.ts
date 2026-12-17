import { facets } from '../../shared/catalog-facets'
import { all, categories, summaries } from './catalog'
import type { Entry } from './shared'

type Topic = { id: string; name: string; path: string; category: string }
const memberships = new Map<string, Topic[]>()
for (const category of categories) {
  for (const topic of category.topics) {
    const record = {
      id: topic.id,
      name: topic.name,
      category: category.id,
      path: '/resources/' + category.id + (category.topics.length === 1 ? '' : '/' + topic.id)
    }
    const children = new Map(
      topic.subtopics?.flatMap((child) => {
        const subtopic = {
          category: category.id,
          id: topic.id + '/' + child.id,
          name: child.name,
          path: '/resources/' + category.id + '/' + topic.id + '/' + child.id
        }
        return child.rows.map((r) => [r.url, subtopic] as const)
      })
    )
    for (const row of topic.rows) {
      const topics = memberships.get(row.url) ?? []
      topics.push(record)
      const child = children.get(row.url)
      if (child) topics.push(child)
      memberships.set(row.url, topics)
    }
  }
}

// Weight distinctive shared terms more highly than common catalog vocabulary.
const stop = new Set(
  'the for with from and its that this your you via free online learn learning platform courses course practice based interactive coding programming'.split(
    ' '
  )
)
const frequency = new Map<string, number>()
const profiles = all.map((row) => {
  const words = new Set(
    row.description
      .toLowerCase()
      .match(/[a-z0-9][a-z0-9+#]{2,}/g)
      ?.filter((w) => !stop.has(w))
  )
  for (const word of words) frequency.set(word, (frequency.get(word) ?? 0) + 1)
  return {
    row,
    summary: summaries.get(row.url) ?? row.description,
    labels: facets(row, summaries.get(row.url)),
    words,
    topics: memberships.get(row.url)!,
    host: new URL(row.url).hostname.replace(/^www\./, '')
  }
})
// Two platforms covering several of the same topics are stronger alternatives.
const platformTopics = new Map<string, Set<string>>()
for (const { host, topics } of profiles) {
  const paths = platformTopics.get(host) ?? new Set<string>()
  for (const t of topics) paths.add(t.path)
  platformTopics.set(host, paths)
}
export const resources = new Map(profiles.map((p) => [p.row.slug, p]))
if (resources.size !== all.length) throw new Error('Duplicate resource path')
const related = new Map<string, Entry[]>()
export function similarResources(source: (typeof profiles)[number], limit = 6) {
  const key = source.row.slug
  const cached = related.get(key)
  if (cached && limit <= 13) {
    related.delete(key)
    related.set(key, cached)
    return cached.slice(0, limit)
  }
  const topics = new Set(source.topics.map((t) => t.path))
  const groups = new Set(source.topics.map((t) => t.category))
  const candidates = []
  const platform = platformTopics.get(source.host)!
  for (const other of profiles) {
    if (
      other.row.accessCheck?.status === 'unconfirmed' ||
      other.row.canonicalSlug ||
      other.host === source.host ||
      other.row.name === source.row.name
    )
      continue
    const sameTopic = other.topics.some((t) => topics.has(t.path))
    const sameCategory = other.topics.some((t) => groups.has(t.category))
    let overlap = 0
    for (const word of source.words) {
      if (other.words.has(word)) overlap += Math.log(all.length / frequency.get(word)!)
    }
    if (!sameCategory && overlap < 6) continue
    const sharedTopics = sameTopic
      ? [...platformTopics.get(other.host)!].filter((path) => platform.has(path)).length
      : 0
    const score =
      (sameTopic ? 12 : sameCategory ? 4 : 0) +
      overlap +
      Math.min(3, Math.max(0, sharedTopics - 1)) * 3 +
      (source.row.price === other.row.price ? 1 : 0) +
      (sameTopic
        ? Math.min(
            5,
            other.labels.filter(
              (tag) =>
                source.labels.includes(tag) &&
                [
                  'Browser',
                  'Local',
                  'No account',
                  'Interactive',
                  'Practice',
                  'Course',
                  'Beginner',
                  'Advanced',
                  'Video',
                  'Mock interview'
                ].includes(tag)
            ).length
          )
        : 0)
    candidates.push({ other, score })
  }
  candidates.sort(
    (a, b) => b.score - a.score || a.other.row.slug.localeCompare(b.other.row.slug, 'en')
  )
  const hosts = new Set<string>()
  const rows: Entry[] = []
  for (const { other } of candidates) {
    if (hosts.has(other.host)) continue
    hosts.add(other.host)
    rows.push({ ...other.row, labels: other.labels })
    if (rows.length === Math.max(13, limit)) break
  }
  if (related.size >= 128) related.delete(related.keys().next().value!)
  related.set(key, rows.slice(0, 13))
  return rows.slice(0, limit)
}
